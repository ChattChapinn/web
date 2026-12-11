/**
 * Strongly-Typed Socket.IO Event Contracts
 * Provides type-safe client ↔ server communication
 */

import { FormattedMessage, User } from './';

// ============================================
// Client → Server Events (what client emits)
// ============================================

export interface JoinRoomPayload {
  readonly username: string;
  readonly room: string;
  readonly avatar?: string;
}

export interface ChatMessagePayload {
  readonly content?: string;
  readonly image?: string;
  readonly recipient?: string;
  readonly timestamp?: number;
}

export interface TypingPayload {
  readonly isTyping: boolean;
}

export interface VideoCallTargetPayload {
  readonly recipient: string;
}

export interface VideoCallRejectPayload {
  readonly recipient: string;
  readonly reason?: string;
}

export interface VideoCallSdpPayload {
  readonly recipient: string;
  readonly sdp: Record<string, unknown>;
}

export interface VideoCallIcePayload {
  readonly recipient: string;
  readonly candidate: Record<string, unknown>;
}

export interface VideoCallEndPayload {
  readonly recipient?: string;
}

// Map of events client can emit to server
export interface ClientToServerEvents {
  joinRoom: (data: JoinRoomPayload) => void;
  chatMessage: (data: string | ChatMessagePayload) => void;
  typing: (data: TypingPayload) => void;
  leaveRoom: () => void;
  videoCallRequest: (data: VideoCallTargetPayload) => void;
  videoCallAccept: (data: VideoCallTargetPayload) => void;
  videoCallReject: (data: VideoCallRejectPayload) => void;
  videoCallOffer: (data: VideoCallSdpPayload) => void;
  videoCallAnswer: (data: VideoCallSdpPayload) => void;
  videoCallIceCandidate: (data: VideoCallIcePayload) => void;
  videoCallEnd: (data?: VideoCallEndPayload) => void;
}

// ============================================
// Server → Client Events (what server emits)
// ============================================

export interface RoomUsersPayload {
  readonly room: string;
  readonly users: readonly User[];
}

export interface UserTypingPayload {
  readonly username: string;
  readonly isTyping: boolean;
}

export interface VideoCallIncomingPayload {
  readonly from: string;
  readonly avatar?: string;
}

export interface VideoCallRejectedPayload {
  readonly from: string;
  readonly reason?: string;
}

export interface VideoCallIncomingSdpPayload {
  readonly from: string;
  readonly sdp: Record<string, unknown>;
}

export interface VideoCallIncomingIcePayload {
  readonly from: string;
  readonly candidate: Record<string, unknown>;
}

export interface VideoCallEndedPayload {
  readonly from: string;
  readonly reason?: string;
}

export interface VideoCallErrorPayload {
  readonly message: string;
}

// Map of events server can emit to client
export interface ServerToClientEvents {
  message: (message: FormattedMessage) => void;
  roomUsers: (data: RoomUsersPayload) => void;
  usernameError: (error: string) => void;
  userTyping: (data: UserTypingPayload) => void;
  error: (error: { code: string; message: string }) => void;
  videoCallIncoming: (data: VideoCallIncomingPayload) => void;
  videoCallAccepted: (data: VideoCallIncomingPayload) => void;
  videoCallRejected: (data: VideoCallRejectedPayload) => void;
  videoCallOffer: (data: VideoCallIncomingSdpPayload) => void;
  videoCallAnswer: (data: VideoCallIncomingSdpPayload) => void;
  videoCallIceCandidate: (data: VideoCallIncomingIcePayload) => void;
  videoCallEnded: (data: VideoCallEndedPayload) => void;
  videoCallError: (data: VideoCallErrorPayload) => void;
}

// ============================================
// Inter-Server Events (for scaling with Redis)
// ============================================

export interface InterServerEvents {
  ping: () => void;
  userCountUpdate: (count: number) => void;
}

// ============================================
// Socket Data (stored per connection)
// ============================================

export interface SocketData {
  user?: User;
  joinedAt?: Date;
  lastActivity?: Date;
}

// ============================================
// Typed Socket Instance
// ============================================

import { Server, Socket } from 'socket.io';

export type TypedServer = Server<
  ClientToServerEvents,
  ServerToClientEvents,
  InterServerEvents,
  SocketData
>;

export type TypedSocket = Socket<
  ClientToServerEvents,
  ServerToClientEvents,
  InterServerEvents,
  SocketData
>;

// ============================================
// Event Names as Constants (for consistency)
// ============================================

export const SocketEvents = {
  // Client → Server
  JOIN_ROOM: 'joinRoom',
  CHAT_MESSAGE: 'chatMessage',
  TYPING: 'typing',
  LEAVE_ROOM: 'leaveRoom',
  VIDEO_CALL_REQUEST: 'videoCallRequest',
  VIDEO_CALL_ACCEPT: 'videoCallAccept',
  VIDEO_CALL_REJECT: 'videoCallReject',
  VIDEO_CALL_OFFER: 'videoCallOffer',
  VIDEO_CALL_ANSWER: 'videoCallAnswer',
  VIDEO_CALL_ICE: 'videoCallIceCandidate',
  VIDEO_CALL_END: 'videoCallEnd',
  
  // Server → Client
  MESSAGE: 'message',
  ROOM_USERS: 'roomUsers',
  USERNAME_ERROR: 'usernameError',
  USER_TYPING: 'userTyping',
  ERROR: 'error',
  VIDEO_CALL_INCOMING: 'videoCallIncoming',
  VIDEO_CALL_ACCEPTED: 'videoCallAccepted',
  VIDEO_CALL_REJECTED: 'videoCallRejected',
  VIDEO_CALL_ENDED: 'videoCallEnded',
  VIDEO_CALL_ERROR: 'videoCallError',
  
  // Connection
  CONNECTION: 'connection',
  DISCONNECT: 'disconnect',
} as const;

export type SocketEventName = typeof SocketEvents[keyof typeof SocketEvents];
