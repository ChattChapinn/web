/**
 * Socket.IO Event Handlers
 * Decoupled socket event handlers with proper typing
 */

import { TypedSocket, TypedServer, SocketEvents, JoinRoomPayload } from '../types/socket.types';
import { userService } from '../services/user.service';
import { messageService } from '../services/message.service';
import { validate, joinRoomSchema, messageSchema } from '../validation/schemas';
import { createLogger } from '../services/logger.service';

const logger = createLogger('SocketHandler');

/**
 * Broadcast room users update to all users in a room
 */
function broadcastRoomUsers(io: TypedServer, room: string): void {
  const users = userService.getRoomUsers(room);
  io.to(room).emit(SocketEvents.ROOM_USERS, { room, users });
}

/**
 * Handle user joining a room
 */
export function handleJoinRoom(
  io: TypedServer,
  socket: TypedSocket,
  data: JoinRoomPayload
): void {
  logger.debug('Join room attempt', { socketId: socket.id, data });

  // Validate input
  const validationResult = validate(joinRoomSchema, data);
  if (!validationResult.success) {
    logger.warn('Join room validation failed', { 
      socketId: socket.id, 
      error: validationResult.error.message 
    });
    socket.emit(SocketEvents.USERNAME_ERROR, validationResult.error.message);
    return;
  }

  const { username, room, avatar } = validationResult.data;

  // Attempt to join
  const joinResult = userService.join(socket.id, username, room, avatar);
  if (!joinResult.success) {
    logger.warn('Join room failed', { 
      socketId: socket.id, 
      error: joinResult.error.message 
    });
    socket.emit(SocketEvents.USERNAME_ERROR, joinResult.error.message);
    return;
  }

  const user = joinResult.data;
  
  // Store user data in socket
  socket.data.user = user;
  socket.data.joinedAt = new Date();

  // Join the socket.io room
  socket.join(user.room);

  // Welcome the current user
  socket.emit(SocketEvents.MESSAGE, messageService.welcome());

  // Broadcast to others in room
  socket.broadcast
    .to(user.room)
    .emit(SocketEvents.MESSAGE, messageService.userJoined(user.username));

  // Update room users list
  broadcastRoomUsers(io, user.room);

  logger.info('User joined room successfully', { 
    userId: socket.id, 
    username: user.username, 
    room: user.room,
    avatar: user.avatar,
  });
}

/**
 * Handle incoming chat message (supports regular room message or private whisper)
 */
export function handleChatMessage(
  io: TypedServer,
  socket: TypedSocket,
  payload: string | { content?: string; recipient?: string; image?: string }
): void {
  const user = socket.data.user ?? userService.getById(socket.id);

  if (!user) {
    logger.warn('Message from unknown user', { socketId: socket.id });
    socket.emit(SocketEvents.ERROR, {
      code: 'USER_NOT_FOUND',
      message: 'You must join a room first',
    });
    return;
  }

  let rawMessage = typeof payload === 'string' ? payload : (payload.content || '');
  let rawImage = typeof payload === 'object' && payload.image ? payload.image : undefined;
  let targetRecipient = typeof payload === 'object' && payload.recipient ? payload.recipient.trim() : undefined;

  // Validate image format if present (must be a valid data:image URL under 7MB)
  if (rawImage) {
    if (!rawImage.startsWith('data:image/') || rawImage.length > 7 * 1024 * 1024) {
      socket.emit(SocketEvents.ERROR, {
        code: 'INVALID_IMAGE',
        message: 'La imagen no tiene un formato válido o excede el límite de tamaño.',
      });
      return;
    }
  }

  // Also support slash commands: /w <usuario> <mensaje> or /privado <usuario> <mensaje> or /dm <usuario> <mensaje>
  const whisperMatch = rawMessage.match(/^(\/w|\/privado|\/dm)\s+([a-zA-Z0-9_-]+)(?:\s+(.*))?$/i);
  if (whisperMatch) {
    targetRecipient = whisperMatch[2];
    rawMessage = whisperMatch[3] || '';
  }

  // Must have either message text or an image
  if (!rawMessage.trim() && !rawImage) {
    socket.emit(SocketEvents.ERROR, {
      code: 'INVALID_MESSAGE',
      message: 'El mensaje o la imagen no puede estar vacío.',
    });
    return;
  }

  let sanitizedMessage = '';
  if (rawMessage.trim()) {
    const validationResult = validate(messageSchema, rawMessage);
    if (!validationResult.success) {
      logger.warn('Message validation failed', {
        socketId: socket.id,
        error: validationResult.error.message,
      });
      socket.emit(SocketEvents.ERROR, {
        code: 'INVALID_MESSAGE',
        message: validationResult.error.message,
      });
      return;
    }
    sanitizedMessage = validationResult.data;
  }

  // Update last activity
  socket.data.lastActivity = new Date();

  // Handle private message if recipient specified
  if (targetRecipient && targetRecipient.toUpperCase() !== 'ALL' && targetRecipient !== '') {
    if (targetRecipient.toLowerCase() === user.username.toLowerCase()) {
      socket.emit(
        SocketEvents.MESSAGE,
        messageService.botMessage('No puedes enviarte mensajes privados a ti mismo.')
      );
      return;
    }

    const recipientUser = userService.getByUsername(targetRecipient);
    if (!recipientUser || recipientUser.room !== user.room) {
      socket.emit(
        SocketEvents.MESSAGE,
        messageService.botMessage(`El usuario "${targetRecipient}" no se encuentra en esta sala.`)
      );
      return;
    }

    const formattedPrivateMsg = messageService.format(user.username, sanitizedMessage, {
      avatar: user.avatar,
      isPrivate: true,
      recipient: recipientUser.username,
      image: rawImage,
    });

    // Send to recipient socket
    io.to(recipientUser.id).emit(SocketEvents.MESSAGE, formattedPrivateMsg);
    // Send copy back to sender socket
    socket.emit(SocketEvents.MESSAGE, formattedPrivateMsg);

    logger.debug('Private message sent with image/text', {
      from: user.username,
      to: recipientUser.username,
      room: user.room,
      hasImage: !!rawImage,
    });
    return;
  }

  // Broadcast message to room (Public messages are strictly text-only; photos are exclusive to private chats)
  io.to(user.room).emit(
    SocketEvents.MESSAGE,
    messageService.format(user.username, sanitizedMessage, {
      avatar: user.avatar,
    })
  );

  logger.debug('Message sent', { 
    username: user.username, 
    room: user.room,
    messageLength: sanitizedMessage.length,
    hasImage: !!rawImage,
  });
}

/**
 * Handle user typing indicator
 */
export function handleTyping(
  socket: TypedSocket,
  data: { isTyping: boolean }
): void {
  const user = socket.data.user ?? userService.getById(socket.id);

  if (!user) return;

  socket.broadcast.to(user.room).emit(SocketEvents.USER_TYPING, {
    username: user.username,
    isTyping: data.isTyping,
  });
}

/**
 * Track active/ringing 1-on-1 private video calls (socketId -> partnerSocketId)
 */
const activeCallPartners = new Map<string, string>();

function clearCallPair(socketId: string): string | undefined {
  const partnerId = activeCallPartners.get(socketId);
  if (partnerId) {
    activeCallPartners.delete(socketId);
    if (activeCallPartners.get(partnerId) === socketId) {
      activeCallPartners.delete(partnerId);
    }
  }
  return partnerId;
}

function getValidatedCallTarget(socket: TypedSocket, recipientName?: string) {
  const caller = socket.data.user ?? userService.getById(socket.id);
  if (!caller) {
    socket.emit(SocketEvents.VIDEO_CALL_ERROR, {
      message: 'Debes estar conectado a una sala para iniciar una videollamada.',
    });
    return null;
  }

  const trimmed = recipientName?.trim();
  if (!trimmed) {
    socket.emit(SocketEvents.VIDEO_CALL_ERROR, {
      message: 'No se especificó el usuario para la videollamada.',
    });
    return null;
  }

  if (trimmed.toLowerCase() === caller.username.toLowerCase()) {
    socket.emit(SocketEvents.VIDEO_CALL_ERROR, {
      message: 'No puedes iniciar una videollamada contigo mismo.',
    });
    return null;
  }

  const recipient = userService.getByUsername(trimmed);
  if (!recipient || recipient.room !== caller.room) {
    socket.emit(SocketEvents.VIDEO_CALL_ERROR, {
      message: `El usuario "${trimmed}" ya no se encuentra en esta sala.`,
    });
    return null;
  }

  return { caller, recipient };
}

/**
 * Handle user disconnect
 */
export function handleDisconnect(io: TypedServer, socket: TypedSocket): void {
  const user = userService.leave(socket.id);

  // Clean up any active or ringing video call
  const partnerId = clearCallPair(socket.id);
  if (partnerId && user) {
    io.to(partnerId).emit(SocketEvents.VIDEO_CALL_ENDED, {
      from: user.username,
      reason: 'disconnected',
    });
  }

  if (user) {
    // Notify room
    io.to(user.room).emit(
      SocketEvents.MESSAGE,
      messageService.userLeft(user.username)
    );

    // Update room users list
    broadcastRoomUsers(io, user.room);

    logger.info('User disconnected', { 
      userId: socket.id, 
      username: user.username, 
      room: user.room 
    });
  }
}

/**
 * Register all socket event handlers
 */
export function registerSocketHandlers(io: TypedServer): void {
  io.on(SocketEvents.CONNECTION, (socket: TypedSocket) => {
    logger.debug('New connection', { socketId: socket.id });

    // Register event handlers
    socket.on(SocketEvents.JOIN_ROOM, (data) => {
      handleJoinRoom(io, socket, data);
    });

    socket.on(SocketEvents.CHAT_MESSAGE, (msg) => {
      handleChatMessage(io, socket, msg);
    });

    socket.on(SocketEvents.TYPING, (data) => {
      handleTyping(socket, data);
    });

    // ============================================
    // WebRTC 1-on-1 Private Video Call Signaling
    // ============================================

    socket.on(SocketEvents.VIDEO_CALL_REQUEST, (data) => {
      const pair = getValidatedCallTarget(socket, data?.recipient);
      if (!pair) return;

      const { caller, recipient } = pair;

      if (activeCallPartners.has(caller.id)) {
        socket.emit(SocketEvents.VIDEO_CALL_ERROR, {
          message: 'Ya tienes una videollamada activa o en curso.',
        });
        return;
      }

      if (activeCallPartners.has(recipient.id)) {
        socket.emit(SocketEvents.VIDEO_CALL_ERROR, {
          message: `${recipient.username} ya está en otra videollamada en este momento.`,
        });
        return;
      }

      activeCallPartners.set(caller.id, recipient.id);
      activeCallPartners.set(recipient.id, caller.id);

      io.to(recipient.id).emit(SocketEvents.VIDEO_CALL_INCOMING, {
        from: caller.username,
        avatar: caller.avatar,
      });

      logger.debug('Video call requested', {
        from: caller.username,
        to: recipient.username,
        room: caller.room,
      });
    });

    socket.on(SocketEvents.VIDEO_CALL_ACCEPT, (data) => {
      const pair = getValidatedCallTarget(socket, data?.recipient);
      if (!pair) return;

      const { caller: accepter, recipient: requester } = pair;
      if (activeCallPartners.get(accepter.id) !== requester.id) {
        socket.emit(SocketEvents.VIDEO_CALL_ERROR, {
          message: 'La solicitud de videollamada ya expiró o fue cancelada.',
        });
        return;
      }

      io.to(requester.id).emit(SocketEvents.VIDEO_CALL_ACCEPTED, {
        from: accepter.username,
        avatar: accepter.avatar,
      });

      logger.debug('Video call accepted', {
        accepter: accepter.username,
        requester: requester.username,
      });
    });

    socket.on(SocketEvents.VIDEO_CALL_REJECT, (data) => {
      const user = socket.data.user ?? userService.getById(socket.id);
      const partnerId = clearCallPair(socket.id);
      if (partnerId && user) {
        io.to(partnerId).emit(SocketEvents.VIDEO_CALL_REJECTED, {
          from: user.username,
          reason: data?.reason || 'declined',
        });
      }
    });

    socket.on(SocketEvents.VIDEO_CALL_OFFER, (data) => {
      const user = socket.data.user ?? userService.getById(socket.id);
      const partnerId = activeCallPartners.get(socket.id);
      if (!user || !partnerId || !data?.sdp) return;

      io.to(partnerId).emit(SocketEvents.VIDEO_CALL_OFFER, {
        from: user.username,
        sdp: data.sdp,
      });
    });

    socket.on(SocketEvents.VIDEO_CALL_ANSWER, (data) => {
      const user = socket.data.user ?? userService.getById(socket.id);
      const partnerId = activeCallPartners.get(socket.id);
      if (!user || !partnerId || !data?.sdp) return;

      io.to(partnerId).emit(SocketEvents.VIDEO_CALL_ANSWER, {
        from: user.username,
        sdp: data.sdp,
      });
    });

    socket.on(SocketEvents.VIDEO_CALL_ICE, (data) => {
      const user = socket.data.user ?? userService.getById(socket.id);
      const partnerId = activeCallPartners.get(socket.id);
      if (!user || !partnerId || !data?.candidate) return;

      io.to(partnerId).emit(SocketEvents.VIDEO_CALL_ICE, {
        from: user.username,
        candidate: data.candidate,
      });
    });

    socket.on(SocketEvents.VIDEO_CALL_END, () => {
      const user = socket.data.user ?? userService.getById(socket.id);
      const partnerId = clearCallPair(socket.id);
      if (partnerId && user) {
        io.to(partnerId).emit(SocketEvents.VIDEO_CALL_ENDED, {
          from: user.username,
          reason: 'ended',
        });
      }
    });

    socket.on(SocketEvents.DISCONNECT, () => {
      handleDisconnect(io, socket);
    });

    // Error handling for this socket
    socket.on('error', (error) => {
      logger.error('Socket error', error, { socketId: socket.id });
    });
  });

  logger.info('Socket handlers registered');
}
