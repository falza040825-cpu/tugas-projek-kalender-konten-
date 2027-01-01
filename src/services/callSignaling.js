/**
 * WebRTC + Socket.IO Signaling Service — Yayasan Motivator Qur'an Content Operations
 * - Terhubung ke server Socket.IO (origin yang sama dengan VITE_API_BASE_URL, default http://localhost:4000)
 * - Menggunakan STUN server publik Google: stun:stun.l.google.com:19302
 * - Menangani event signaling: call:offer, call:answer, call:ice-candidate, call:reject, call:end, call:user-offline
 */

import { io } from 'socket.io-client';
import { getApiBaseUrl, getAuthToken } from './apiClient.js';

const ICE_SERVERS = [
  { urls: 'stun:stun.l.google.com:19302' },
];

let socket = null;
let connectedUserId = '';
let incomingCallCallback = null;
let activeCallCtx = null;

export function getSignalingServerUrl() {
  const apiUrl = getApiBaseUrl();
  try {
    const parsed = new URL(apiUrl);
    return `${parsed.protocol}//${parsed.host}`;
  } catch {
    return apiUrl.replace(/\/api\/v\d+\/?$/i, '') || 'http://localhost:4000';
  }
}

export function isCallSocketConnected() {
  return Boolean(socket && socket.connected);
}

export function setIncomingCallHandler(handler) {
  incomingCallCallback = typeof handler === 'function' ? handler : null;
}

export function connectCallSocket(user) {
  if (typeof window === 'undefined' || !user?.id) return null;
  const userId = String(user.id);

  if (socket && connectedUserId === userId) {
    if (!socket.connected) socket.connect();
    return socket;
  }

  disconnectCallSocket();
  connectedUserId = userId;

  const serverUrl = getSignalingServerUrl();
  socket = io(serverUrl, {
    auth: {
      userId,
      email: user.email || '',
      name: user.name || '',
      role: user.role || '',
      token: getAuthToken() || '',
    },
    query: { userId },
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionAttempts: 5,
    reconnectionDelay: 2000,
    timeout: 6000,
  });

  socket.on('connect', () => {
    socket?.emit('user:register', {
      userId,
      email: user.email || '',
      name: user.name || '',
      role: user.role || '',
    });
  });

  socket.on('call:offer', (payload) => {
    if (!payload) return;
    if (activeCallCtx) {
      socket?.emit('call:reject', {
        toUserId: payload.fromUser?.id || payload.fromUserId,
        reason: 'Pengguna sedang dalam panggilan lain.',
      });
      return;
    }
    if (incomingCallCallback) {
      incomingCallCallback(payload);
    }
  });

  socket.on('call:answer', async (payload) => {
    if (!activeCallCtx || !activeCallCtx.pc || !payload?.answer) return;
    try {
      await activeCallCtx.pc.setRemoteDescription(new RTCSessionDescription(payload.answer));
      activeCallCtx.onStateChange?.('connected', 'Tersambung');
      flushPendingIceCandidates(activeCallCtx);
    } catch (err) {
      activeCallCtx.onError?.(`Gagal menyambungkan panggilan: ${err?.message || 'SDP error'}`);
    }
  });

  socket.on('call:ice-candidate', async (payload) => {
    if (!activeCallCtx || !payload?.candidate) return;
    const cand = new RTCIceCandidate(payload.candidate);
    if (activeCallCtx.pc && activeCallCtx.pc.remoteDescription) {
      try {
        await activeCallCtx.pc.addIceCandidate(cand);
      } catch {
        // Abaikan kandidat terlambat
      }
    } else {
      activeCallCtx.pendingCandidates.push(cand);
    }
  });

  socket.on('call:reject', (payload) => {
    if (!activeCallCtx) return;
    const reason = payload?.reason || 'Panggilan ditolak oleh penerima.';
    const onEnded = activeCallCtx.onEnded;
    cleanupActivePeer(false);
    onEnded?.(reason);
  });

  socket.on('call:user-offline', (payload) => {
    if (!activeCallCtx) return;
    const reason = payload?.message || 'Pengguna sedang offline atau tidak membuka aplikasi.';
    const onEnded = activeCallCtx.onEnded;
    cleanupActivePeer(false);
    onEnded?.(reason);
  });

  socket.on('call:end', () => {
    if (!activeCallCtx) return;
    const onEnded = activeCallCtx.onEnded;
    cleanupActivePeer(false);
    onEnded?.('Panggilan diakhiri oleh lawan bicara.');
  });

  return socket;
}

export function disconnectCallSocket() {
  cleanupActivePeer(true);
  if (socket) {
    try {
      socket.disconnect();
    } catch {}
    socket = null;
  }
  connectedUserId = '';
}

async function flushPendingIceCandidates(ctx) {
  if (!ctx?.pc || !ctx.pendingCandidates?.length) return;
  const list = ctx.pendingCandidates.splice(0);
  for (const c of list) {
    try {
      await ctx.pc.addIceCandidate(c);
    } catch {}
  }
}

function translateMediaError(err, mode) {
  const name = err?.name || '';
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
    return mode === 'video'
      ? 'Izin kamera & mikrofon ditolak. Aktifkan izin di pengaturan browser lalu coba lagi.'
      : 'Izin mikrofon ditolak. Aktifkan izin mikrofon di pengaturan browser lalu coba lagi.';
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return mode === 'video'
      ? 'Perangkat kamera atau mikrofon tidak ditemukan pada perangkat ini.'
      : 'Perangkat mikrofon tidak ditemukan pada perangkat ini.';
  }
  return `Tidak dapat mengakses media perangkat: ${err?.message || 'Error perangkat'}`;
}

async function acquireLocalMedia(mode) {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
    throw new Error('Browser tidak mendukung akses kamera/mikrofon WebRTC (memerlukan HTTPS atau localhost).');
  }
  const constraints = mode === 'video'
    ? { audio: true, video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' } }
    : { audio: true, video: false };
  return navigator.mediaDevices.getUserMedia(constraints);
}

function createPeerConnection(ctx) {
  const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });

  if (ctx.localStream) {
    ctx.localStream.getTracks().forEach(track => pc.addTrack(track, ctx.localStream));
  }

  pc.onicecandidate = (e) => {
    if (e.candidate && socket && ctx.peerUserId) {
      socket.emit('call:ice-candidate', {
        toUserId: ctx.peerUserId,
        candidate: e.candidate,
      });
    }
  };

  pc.ontrack = (e) => {
    const stream = e.streams?.[0] || null;
    if (stream) {
      ctx.remoteStream = stream;
      ctx.onRemoteStream?.(stream);
    }
  };

  pc.onconnectionstatechange = () => {
    const st = pc.connectionState;
    if (st === 'connected') {
      ctx.onStateChange?.('connected', 'Tersambung');
    } else if (st === 'disconnected' || st === 'failed') {
      const onEnded = ctx.onEnded;
      cleanupActivePeer(false);
      onEnded?.('Koneksi panggilan terputus.');
    }
  };

  return pc;
}

export async function startOutgoingCall({
  callerUser,
  targetUserId,
  targetEmail = '',
  targetName = 'Anggota Tim',
  roomId = '',
  mode = 'video',
  onStateChange,
  onLocalStream,
  onRemoteStream,
  onError,
  onEnded,
}) {
  cleanupActivePeer(true);

  if (callerUser?.id) {
    connectCallSocket(callerUser);
  }

  let localStream = null;
  try {
    localStream = await acquireLocalMedia(mode);
  } catch (err) {
    const msg = translateMediaError(err, mode);
    onError?.(msg);
    return { ok: false, error: msg };
  }

  const ctx = {
    mode,
    peerUserId: targetUserId || '',
    roomId,
    localStream,
    remoteStream: null,
    pc: null,
    pendingCandidates: [],
    micEnabled: true,
    camEnabled: mode === 'video',
    onStateChange,
    onLocalStream,
    onRemoteStream,
    onError,
    onEnded,
  };
  activeCallCtx = ctx;
  onLocalStream?.(localStream);

  if (!targetUserId) {
    onStateChange?.('local_preview', 'Mode Grup / Pratinjau Lokal');
    onError?.('Panggilan langsung 1-on-1 membutuhkan ruang Pesan Pribadi (DM) dengan anggota tujuan.');
    return { ok: true, localOnly: true };
  }

  if (!socket || !socket.connected) {
    onStateChange?.('offline', 'Server signaling belum tersambung');
    onError?.(`Server Socket.IO (${getSignalingServerUrl()}) belum aktif atau sedang offline. Pastikan socket.io sudah terpasang di backend port 4000.`);
    return { ok: true, signalingOffline: true };
  }

  try {
    ctx.pc = createPeerConnection(ctx);
    const offer = await ctx.pc.createOffer();
    await ctx.pc.setLocalDescription(offer);

    onStateChange?.('calling', `Memanggil ${targetName}...`);
    socket.emit('call:offer', {
      toUserId: targetUserId,
      toEmail: targetEmail,
      roomId,
      mode,
      offer,
      fromUser: {
        id: callerUser.id,
        name: callerUser.name,
        email: callerUser.email,
        role: callerUser.role,
        avatar: callerUser.avatar,
        avatarClass: callerUser.avatarClass,
      },
    });
    return { ok: true };
  } catch (err) {
    const msg = `Gagal memulai panggilan WebRTC: ${err?.message || 'Error'}`;
    onError?.(msg);
    return { ok: false, error: msg };
  }
}

export async function acceptIncomingCall({
  callerUser,
  incomingData,
  onStateChange,
  onLocalStream,
  onRemoteStream,
  onError,
  onEnded,
}) {
  cleanupActivePeer(false);
  const mode = incomingData?.mode === 'voice' ? 'voice' : 'video';
  const fromUserId = incomingData?.fromUser?.id || incomingData?.fromUserId || '';

  let localStream = null;
  try {
    localStream = await acquireLocalMedia(mode);
  } catch (err) {
    const msg = translateMediaError(err, mode);
    rejectIncomingCall(incomingData, 'Perangkat media penerima tidak tersedia.');
    onError?.(msg);
    return { ok: false, error: msg };
  }

  const ctx = {
    mode,
    peerUserId: fromUserId,
    roomId: incomingData?.roomId || '',
    localStream,
    remoteStream: null,
    pc: null,
    pendingCandidates: [],
    micEnabled: true,
    camEnabled: mode === 'video',
    onStateChange,
    onLocalStream,
    onRemoteStream,
    onError,
    onEnded,
  };
  activeCallCtx = ctx;
  onLocalStream?.(localStream);

  try {
    ctx.pc = createPeerConnection(ctx);
    await ctx.pc.setRemoteDescription(new RTCSessionDescription(incomingData.offer));
    await flushPendingIceCandidates(ctx);

    const answer = await ctx.pc.createAnswer();
    await ctx.pc.setLocalDescription(answer);

    socket?.emit('call:answer', {
      toUserId: fromUserId,
      roomId: ctx.roomId,
      answer,
      fromUser: {
        id: callerUser?.id || '',
        name: callerUser?.name || '',
        role: callerUser?.role || '',
      },
    });
    onStateChange?.('connected', 'Tersambung');
    return { ok: true };
  } catch (err) {
    const msg = `Gagal menerima panggilan: ${err?.message || 'Error'}`;
    onError?.(msg);
    return { ok: false, error: msg };
  }
}

export function rejectIncomingCall(incomingData, reason = 'Panggilan ditolak.') {
  const fromUserId = incomingData?.fromUser?.id || incomingData?.fromUserId || '';
  if (socket && fromUserId) {
    socket.emit('call:reject', {
      toUserId: fromUserId,
      roomId: incomingData?.roomId || '',
      reason,
    });
  }
}

export function toggleCallMic() {
  if (!activeCallCtx?.localStream) return null;
  activeCallCtx.micEnabled = !activeCallCtx.micEnabled;
  activeCallCtx.localStream.getAudioTracks().forEach(t => {
    t.enabled = activeCallCtx.micEnabled;
  });
  return activeCallCtx.micEnabled;
}

export async function toggleCallCamera() {
  if (!activeCallCtx) return null;
  const next = !activeCallCtx.camEnabled;
  const videoTracks = activeCallCtx.localStream?.getVideoTracks?.() || [];

  if (videoTracks.length > 0) {
    videoTracks.forEach(t => { t.enabled = next; });
    activeCallCtx.camEnabled = next;
    return activeCallCtx.camEnabled;
  }

  if (next && typeof navigator !== 'undefined' && navigator.mediaDevices?.getUserMedia) {
    try {
      const camStream = await navigator.mediaDevices.getUserMedia({ video: true });
      const vTrack = camStream.getVideoTracks()[0];
      if (vTrack && activeCallCtx.localStream) {
        activeCallCtx.localStream.addTrack(vTrack);
        if (activeCallCtx.pc) {
          activeCallCtx.pc.addTrack(vTrack, activeCallCtx.localStream);
        }
        activeCallCtx.camEnabled = true;
        activeCallCtx.onLocalStream?.(activeCallCtx.localStream);
      }
    } catch {
      return false;
    }
  }
  return activeCallCtx.camEnabled;
}

function cleanupActivePeer(emitEnd = true) {
  if (!activeCallCtx) return;
  const ctx = activeCallCtx;
  activeCallCtx = null;

  if (emitEnd && socket && ctx.peerUserId) {
    socket.emit('call:end', {
      toUserId: ctx.peerUserId,
      roomId: ctx.roomId || '',
    });
  }

  try {
    ctx.pc?.close();
  } catch {}
  try {
    ctx.localStream?.getTracks?.().forEach(t => t.stop());
  } catch {}
  try {
    ctx.remoteStream?.getTracks?.().forEach(t => t.stop());
  } catch {}
}

export function endActiveCall() {
  cleanupActivePeer(true);
}

