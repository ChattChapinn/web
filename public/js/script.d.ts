/**
 * ManiaChat Client-side Application
 * Handles Socket.IO communication, Emojis, Avatars, Mentions, Private Messaging & Photo Sharing
 */
interface QsParseOptions {
    ignoreQueryPrefix?: boolean;
}
declare const Qs: {
    parse: (str: string, options?: QsParseOptions) => Record<string, string>;
};
interface Message {
    username: string;
    text: string;
    time: string;
    avatar?: string;
    isPrivate?: boolean;
    recipient?: string;
    image?: string;
}
interface RoomUser {
    username: string;
    avatar?: string;
}
interface RoomUsersData {
    room: string;
    users: Array<RoomUser>;
}
declare const chatForm: HTMLFormElement;
declare const chatMessages: HTMLDivElement;
declare const roomName: HTMLElement;
declare const userList: HTMLUListElement;
declare const msgInput: HTMLInputElement;
declare const toggleSidebarBtn: HTMLButtonElement | null;
declare const closeSidebarBtn: HTMLButtonElement | null;
declare const chatSidebar: HTMLElement | null;
declare const usersCountBadge: HTMLElement | null;
declare const emojiBtn: HTMLButtonElement | null;
declare const emojiPicker: HTMLDivElement | null;
declare const closeEmojiPicker: HTMLButtonElement | null;
declare const emojiGrid: HTMLDivElement | null;
declare const recipientSelect: HTMLSelectElement | null;
declare const privateBadge: HTMLDivElement | null;
declare const lightboxModal: HTMLDivElement | null;
declare const lightboxImg: HTMLImageElement | null;
declare const closeLightbox: HTMLButtonElement | null;
declare const lightboxOverlay: HTMLDivElement | null;
declare const toggleSoundBtn: HTMLButtonElement | null;
declare const soundIcon: HTMLElement | null;
declare let soundEnabled: boolean;
declare let audioCtx: AudioContext | null;
declare const privateChatWindow: HTMLDivElement | null;
declare const privatePartnerName: HTMLElement | null;
declare const privatePartnerAvatar: HTMLElement | null;
declare const privateChatMessages: HTMLDivElement | null;
declare const privateChatForm: HTMLFormElement | null;
declare const privateMsgInput: HTMLInputElement | null;
declare const privatePhotoBtn: HTMLButtonElement | null;
declare const privatePhotoInput: HTMLInputElement | null;
declare const privateImagePreview: HTMLDivElement | null;
declare const privatePreviewImg: HTMLImageElement | null;
declare const privatePreviewName: HTMLElement | null;
declare const privateRemoveImageBtn: HTMLButtonElement | null;
declare const privateEmojiBtn: HTMLButtonElement | null;
declare const privateEmojiPicker: HTMLDivElement | null;
declare const closePrivateEmojiPicker: HTMLButtonElement | null;
declare const privateEmojiGrid: HTMLDivElement | null;
declare const minimizePrivateBtn: HTMLButtonElement | null;
declare const closePrivateBtn: HTMLButtonElement | null;
declare const privateDock: HTMLDivElement | null;
declare let selectedPrivateImageData: string | null;
declare let activePrivatePartner: string | null;
interface PrivateConversation {
    partner: string;
    avatar: string;
    messages: Message[];
    unread: number;
    isMinimized: boolean;
}
declare const privateConversations: Map<string, PrivateConversation>;
declare let currentActiveUsers: Array<RoomUser>;
declare const queryParams: Record<string, string>;
declare const username: string;
declare const room: string;
declare const avatar: string;
declare function clearPrivateSelectedImage(): void;
declare function handlePrivateImageFile(file: File): void;
declare const EMOJI_CATEGORIES: Record<string, string[]>;
declare let currentCategory: string;
declare function renderEmojis(category: string): void;
declare function initPrivateEmojiPicker(): void;
declare function renderPrivateEmojis(category: string): void;
declare function getConvKey(name: string): string;
declare function openPrivateChat(targetUsername: string, targetAvatar?: string): void;
declare function minimizePrivateChat(): void;
declare function closePrivateChat(): void;
declare function renderPrivateDock(): void;
declare function renderAllPrivateMessages(messages: Message[]): void;
declare function appendPrivateMessageDOM(message: Message): void;
declare function updateRecipientUI(): void;
declare function getAudioContext(): AudioContext | null;
declare function updateSoundButtonUI(): void;
/**
 * Play gentle notification sound (synthesized with Web Audio API)
 * @param isPrivateOrMention If true, plays an elevated double chime
 */
declare function playNotificationSound(isPrivateOrMention?: boolean): void;
declare const socket: SocketIOClient.Socket;
/**
 * Output message to chat window
 */
declare function outputMessage(message: Message): void;
/**
 * Escape HTML to prevent XSS injection
 */
declare function escapeHtml(str: string): string;
/**
 * Output room name
 */
declare function outputRoomName(roomNameValue: string): void;
/**
 * Output active users in sidebar
 */
declare function outputUsers(users: Array<RoomUser>): void;
/**
 * Update recipient selector options
 */
declare function updateRecipientOptions(users: Array<RoomUser>): void;
