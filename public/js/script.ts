/**
 * ManiaChat Client-side Application
 * Handles Socket.IO communication, Emojis, Avatars, Mentions, Private Messaging & Photo Sharing
 */

// Type definitions for Qs library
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

// DOM Elements
const chatForm = document.getElementById("chat-form") as HTMLFormElement;
const chatMessages = document.querySelector(".chat-messages") as HTMLDivElement;
const roomName = document.getElementById("room-name") as HTMLElement;
const userList = document.getElementById("users") as HTMLUListElement;
const msgInput = document.getElementById("msg") as HTMLInputElement;

// Navigation & Sidebar Elements
const toggleSidebarBtn = document.getElementById("toggle-sidebar-btn") as HTMLButtonElement | null;
const closeSidebarBtn = document.getElementById("close-sidebar-btn") as HTMLButtonElement | null;
const chatSidebar = document.getElementById("chat-sidebar") as HTMLElement | null;
const usersCountBadge = document.getElementById("users-count-badge") as HTMLElement | null;

// Emoji & Private Message Elements
const emojiBtn = document.getElementById("emoji-btn") as HTMLButtonElement | null;
const emojiPicker = document.getElementById("emoji-picker") as HTMLDivElement | null;
const closeEmojiPicker = document.getElementById("close-emoji-picker") as HTMLButtonElement | null;
const emojiGrid = document.getElementById("emoji-grid") as HTMLDivElement | null;
const recipientSelect = document.getElementById("recipient-select") as HTMLSelectElement | null;
const privateBadge = document.getElementById("private-badge") as HTMLDivElement | null;

// Lightbox Modal Elements
const lightboxModal = document.getElementById("lightbox-modal") as HTMLDivElement | null;
const lightboxImg = document.getElementById("lightbox-img") as HTMLImageElement | null;
const closeLightbox = document.getElementById("close-lightbox") as HTMLButtonElement | null;
const lightboxOverlay = document.getElementById("lightbox-overlay") as HTMLDivElement | null;

// Sound Notification Elements & State
const toggleSoundBtn = document.getElementById("toggle-sound-btn") as HTMLButtonElement | null;
const soundIcon = document.getElementById("sound-icon") as HTMLElement | null;
let soundEnabled: boolean = localStorage.getItem("maniachat_sound") !== "false";
let audioCtx: AudioContext | null = null;

// Dedicated Private Chat Window Elements & State
const privateChatWindow = document.getElementById("private-chat-window") as HTMLDivElement | null;
const privatePartnerName = document.getElementById("private-partner-name") as HTMLElement | null;
const privatePartnerAvatar = document.getElementById("private-partner-avatar") as HTMLElement | null;
const privateChatMessages = document.getElementById("private-chat-messages") as HTMLDivElement | null;
const privateChatForm = document.getElementById("private-chat-form") as HTMLFormElement | null;
const privateMsgInput = document.getElementById("private-msg-input") as HTMLInputElement | null;
const privatePhotoBtn = document.getElementById("private-photo-btn") as HTMLButtonElement | null;
const privatePhotoInput = document.getElementById("private-photo-input") as HTMLInputElement | null;
const privateImagePreview = document.getElementById("private-image-preview") as HTMLDivElement | null;
const privatePreviewImg = document.getElementById("private-preview-img") as HTMLImageElement | null;
const privatePreviewName = document.getElementById("private-preview-name") as HTMLElement | null;
const privateRemoveImageBtn = document.getElementById("private-remove-image-btn") as HTMLButtonElement | null;
const privateEmojiBtn = document.getElementById("private-emoji-btn") as HTMLButtonElement | null;
const privateEmojiPicker = document.getElementById("private-emoji-picker") as HTMLDivElement | null;
const closePrivateEmojiPicker = document.getElementById("close-private-emoji-picker") as HTMLButtonElement | null;
const privateEmojiGrid = document.getElementById("private-emoji-grid") as HTMLDivElement | null;
const minimizePrivateBtn = document.getElementById("minimize-private-btn") as HTMLButtonElement | null;
const closePrivateBtn = document.getElementById("close-private-btn") as HTMLButtonElement | null;
const privateDock = document.getElementById("private-dock") as HTMLDivElement | null;

// Private Video Call Elements (WebRTC P2P)
const privateVideoBtn = document.getElementById("private-video-btn") as HTMLButtonElement | null;
const privateVideoArea = document.getElementById("private-video-area") as HTMLDivElement | null;
const remoteVideo = document.getElementById("remote-video") as HTMLVideoElement | null;
const localVideo = document.getElementById("local-video") as HTMLVideoElement | null;
const remoteVideoPlaceholder = document.getElementById("remote-video-placeholder") as HTMLDivElement | null;
const remoteVideoPlaceholderText = document.getElementById("remote-video-placeholder-text") as HTMLElement | null;
const videoCallStatus = document.getElementById("video-call-status") as HTMLDivElement | null;
const videoCallStatusText = document.getElementById("video-call-status-text") as HTMLElement | null;
const toggleMicBtn = document.getElementById("toggle-mic-btn") as HTMLButtonElement | null;
const toggleCamBtn = document.getElementById("toggle-cam-btn") as HTMLButtonElement | null;
const switchCamBtn = document.getElementById("switch-cam-btn") as HTMLButtonElement | null;
const expandVideoBtn = document.getElementById("expand-video-btn") as HTMLButtonElement | null;
const endVideoBtn = document.getElementById("end-video-btn") as HTMLButtonElement | null;
const incomingCallBanner = document.getElementById("incoming-call-banner") as HTMLDivElement | null;
const incomingCallAvatar = document.getElementById("incoming-call-avatar") as HTMLElement | null;
const incomingCallName = document.getElementById("incoming-call-name") as HTMLElement | null;
const acceptCallBtn = document.getElementById("accept-call-btn") as HTMLButtonElement | null;
const rejectCallBtn = document.getElementById("reject-call-btn") as HTMLButtonElement | null;

let selectedPrivateImageData: string | null = null;
let activePrivatePartner: string | null = null;

interface PrivateConversation {
   partner: string;
   avatar: string;
   messages: Message[];
   unread: number;
   isMinimized: boolean;
}

const privateConversations = new Map<string, PrivateConversation>();
let currentActiveUsers: Array<RoomUser> = [];

// Get query parameters (username, room, avatar)
const queryParams = Qs.parse(location.search, {
   ignoreQueryPrefix: true,
});
const username: string = (queryParams.username as string) || "";
const room: string = (queryParams.room as string) || "";
const avatar: string = (queryParams.avatar as string) || "👦";

// Validate parameters
if (!username || !room) {
   window.location.href = "/";
}

// Mobile sidebar toggle handlers
if (toggleSidebarBtn && chatSidebar) {
   toggleSidebarBtn.addEventListener("click", () => {
      chatSidebar.classList.toggle("show-mobile");
   });
}

if (closeSidebarBtn && chatSidebar) {
   closeSidebarBtn.addEventListener("click", () => {
      chatSidebar.classList.remove("show-mobile");
   });
}

// ============================================
// Private Photo Selection, Compression & Preview
// ============================================

function clearPrivateSelectedImage(): void {
   selectedPrivateImageData = null;
   if (privatePhotoInput) privatePhotoInput.value = "";
   if (privateImagePreview) privateImagePreview.classList.add("hidden");
}

function handlePrivateImageFile(file: File): void {
   if (!file || !file.type.startsWith("image/")) {
      return;
   }

   const reader = new FileReader();
   reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
         const maxDim = 1280;
         let width = img.width;
         let height = img.height;

         if (width > maxDim || height > maxDim) {
            if (width > height) {
               height = Math.round((height * maxDim) / width);
               width = maxDim;
            } else {
               width = Math.round((width * maxDim) / height);
               height = maxDim;
            }
         }

         const canvas = document.createElement("canvas");
         canvas.width = width;
         canvas.height = height;
         const ctx = canvas.getContext("2d");
         if (ctx) {
            ctx.drawImage(img, 0, 0, width, height);
            const compressedData = canvas.toDataURL("image/jpeg", 0.82);
            selectedPrivateImageData = compressedData;

            if (privateImagePreview && privatePreviewImg && privatePreviewName) {
               privatePreviewImg.src = compressedData;
               privatePreviewName.textContent = file.name;
               privateImagePreview.classList.remove("hidden");
            }
            privateMsgInput?.focus();
         }
      };
      img.src = e.target?.result as string;
   };
   reader.readAsDataURL(file);
}

// Support clipboard paste of images strictly in private chat window
window.addEventListener("paste", (e: ClipboardEvent) => {
   const isPrivateActive =
      privateChatWindow &&
      !privateChatWindow.classList.contains("hidden") &&
      document.activeElement === privateMsgInput;

   if (!isPrivateActive) return;

   const items = e.clipboardData?.items;
   if (!items) return;
   for (let i = 0; i < items.length; i++) {
      if (items[i].type.indexOf("image") !== -1) {
         const file = items[i].getAsFile();
         if (file) {
            handlePrivateImageFile(file);
            break;
         }
      }
   }
});

// Private photo input listeners
if (privatePhotoBtn && privatePhotoInput) {
   privatePhotoBtn.addEventListener("click", () => {
      privatePhotoInput.click();
   });

   privatePhotoInput.addEventListener("change", (e: Event) => {
      const target = e.target as HTMLInputElement;
      if (target.files && target.files[0]) {
         handlePrivateImageFile(target.files[0]);
      }
   });
}

if (privateRemoveImageBtn) {
   privateRemoveImageBtn.addEventListener("click", () => {
      clearPrivateSelectedImage();
   });
}

// Lightbox Modal Handlers
if (closeLightbox && lightboxModal) {
   closeLightbox.addEventListener("click", () => {
      lightboxModal.classList.add("hidden");
   });
}

if (lightboxOverlay && lightboxModal) {
   lightboxOverlay.addEventListener("click", () => {
      lightboxModal.classList.add("hidden");
   });
}

document.addEventListener("keydown", (e: KeyboardEvent) => {
   if (e.key === "Escape" && lightboxModal && !lightboxModal.classList.contains("hidden")) {
      lightboxModal.classList.add("hidden");
   }
});

// ============================================
// Emoji Picker Implementation
// ============================================

const EMOJI_CATEGORIES: Record<string, string[]> = {
   smileys: [
      "😀", "😃", "😄", "😁", "😆", "😅", "😂", "🤣", "😊", "😇",
      "🙂", "😉", "😍", "🥰", "😘", "😜", "😎", "🤩", "🥳", "🤔",
      "🤫", "😴", "🤠", "🥺", "😭", "🤯", "🤖", "👻", "👽", "😺"
   ],
   gestures: [
      "👍", "👎", "👏", "🙌", "🤝", "✌️", "🤞", "🤙", "👊", "✊",
      "🙏", "💪", "🫡", "👋", "🫶", "👆", "👇", "👈", "👉", "👌"
   ],
   hearts: [
      "❤️", "🧡", "💛", "💚", "💙", "💜", "🖤", "🤍", "💔", "❤️‍🔥",
      "💖", "💘", "🔥", "✨", "⭐", "🌟", "💯", "💥", "💫", "💢"
   ],
   fun: [
      "🎉", "🎊", "🎈", "🚀", "⚡", "🎮", "⚽", "🏆", "🍕", "🍔",
      "☕", "🍻", "🎵", "🎶", "💬", "🔔", "📌", "💡", "🎯", "👑"
   ]
};

let currentCategory = "smileys";

function renderEmojis(category: string): void {
   if (!emojiGrid) return;
   const list = EMOJI_CATEGORIES[category] || EMOJI_CATEGORIES["smileys"];
   emojiGrid.innerHTML = list
      .map((em) => `<button type="button" class="emoji-item" data-emoji="${em}">${em}</button>`)
      .join("");
}

renderEmojis(currentCategory);

if (emojiBtn && emojiPicker) {
   emojiBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      emojiPicker.classList.toggle("hidden");
   });

   if (closeEmojiPicker) {
      closeEmojiPicker.addEventListener("click", (e) => {
         e.stopPropagation();
         emojiPicker.classList.add("hidden");
      });
   }

   // Close emoji picker on click outside
   document.addEventListener("click", (e) => {
      if (!emojiPicker.contains(e.target as Node) && e.target !== emojiBtn) {
         emojiPicker.classList.add("hidden");
      }
   });

   // Handle emoji category tabs
   document.querySelectorAll(".emoji-tab-btn").forEach((tab) => {
      tab.addEventListener("click", (e) => {
         e.stopPropagation();
         document.querySelectorAll(".emoji-tab-btn").forEach((t) => t.classList.remove("active"));
         (tab as HTMLElement).classList.add("active");
         const cat = (tab as HTMLElement).dataset.cat || "smileys";
         currentCategory = cat;
         renderEmojis(cat);
      });
   });

   // Handle emoji selection
   if (emojiGrid) {
      emojiGrid.addEventListener("click", (e) => {
         e.stopPropagation();
         const target = e.target as HTMLElement;
         const emoji = target.dataset.emoji;
         if (!emoji) return;

         // Insert emoji at cursor position
         const startPos = msgInput.selectionStart || msgInput.value.length;
         const endPos = msgInput.selectionEnd || msgInput.value.length;
         const text = msgInput.value;

         msgInput.value = text.substring(0, startPos) + emoji + text.substring(endPos);
         msgInput.focus();
         msgInput.selectionStart = msgInput.selectionEnd = startPos + emoji.length;
      });
   }
}

// ============================================
// Dedicated Private Chat Window Implementation
// ============================================

function initPrivateEmojiPicker(): void {
   if (!privateEmojiBtn || !privateEmojiPicker || !privateEmojiGrid) return;

   privateEmojiBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      privateEmojiPicker.classList.toggle("hidden");
      if (!privateEmojiPicker.classList.contains("hidden")) {
         renderPrivateEmojis("smileys");
      }
   });

   if (closePrivateEmojiPicker) {
      closePrivateEmojiPicker.addEventListener("click", (e) => {
         e.stopPropagation();
         privateEmojiPicker.classList.add("hidden");
      });
   }

   document.addEventListener("click", (e) => {
      if (!privateEmojiPicker.contains(e.target as Node) && e.target !== privateEmojiBtn) {
         privateEmojiPicker.classList.add("hidden");
      }
   });

   document.querySelectorAll(".private-emoji-tab-btn").forEach((btn) => {
      btn.addEventListener("click", (e) => {
         e.stopPropagation();
         document.querySelectorAll(".private-emoji-tab-btn").forEach((b) => b.classList.remove("active"));
         (btn as HTMLElement).classList.add("active");
         const cat = (btn as HTMLElement).dataset.cat || "smileys";
         renderPrivateEmojis(cat);
      });
   });

   privateEmojiGrid.addEventListener("click", (e) => {
      e.stopPropagation();
      const target = (e.target as HTMLElement).closest(".emoji-item") as HTMLElement | null;
      if (!target || !privateMsgInput) return;
      const emoji = target.dataset.emoji;
      if (!emoji) return;

      const startPos = privateMsgInput.selectionStart || privateMsgInput.value.length;
      const endPos = privateMsgInput.selectionEnd || privateMsgInput.value.length;
      const text = privateMsgInput.value;
      privateMsgInput.value = text.substring(0, startPos) + emoji + text.substring(endPos);
      privateMsgInput.focus();
      privateMsgInput.selectionStart = privateMsgInput.selectionEnd = startPos + emoji.length;
   });
}

function renderPrivateEmojis(category: string): void {
   if (!privateEmojiGrid) return;
   const list = EMOJI_CATEGORIES[category] || EMOJI_CATEGORIES["smileys"];
   privateEmojiGrid.innerHTML = list
      .map((em) => `<button type="button" class="emoji-item" data-emoji="${em}">${em}</button>`)
      .join("");
}

initPrivateEmojiPicker();

if (minimizePrivateBtn) {
   minimizePrivateBtn.addEventListener("click", () => {
      minimizePrivateChat();
   });
}

if (closePrivateBtn) {
   closePrivateBtn.addEventListener("click", () => {
      closePrivateChat();
   });
}

if (privateChatForm && privateMsgInput) {
   privateChatForm.addEventListener("submit", (e: SubmitEvent) => {
      e.preventDefault();
      if (!activePrivatePartner) return;

      const msg = privateMsgInput.value.trim();
      const hasImage = !!selectedPrivateImageData;

      if (!msg && !hasImage) return;

      socket.emit("chatMessage", {
         content: msg,
         image: selectedPrivateImageData || undefined,
         recipient: activePrivatePartner,
      });

      privateMsgInput.value = "";
      clearPrivateSelectedImage();
      privateMsgInput.focus();
   });
}

function getConvKey(name: string): string {
   return name.trim().toLowerCase();
}

function openPrivateChat(targetUsername: string, targetAvatar?: string): void {
   if (!targetUsername || targetUsername.toLowerCase() === username.toLowerCase()) return;
   if (!privateChatWindow) return;

   // Determine avatar and canonical username casing
   const foundUser = currentActiveUsers.find(
      (u) => u.username.toLowerCase() === targetUsername.toLowerCase()
   );
   const canonicalPartner = foundUser ? foundUser.username : targetUsername;
   let resolvedAvatar = targetAvatar;
   if (!resolvedAvatar) {
      resolvedAvatar = foundUser ? (foundUser.avatar || "👦") : "👦";
   }

   activePrivatePartner = canonicalPartner;
   const key = getConvKey(canonicalPartner);

   let conv = privateConversations.get(key);
   if (!conv) {
      conv = {
         partner: canonicalPartner,
         avatar: resolvedAvatar,
         messages: [],
         unread: 0,
         isMinimized: false,
      };
      privateConversations.set(key, conv);
   } else {
      conv.partner = canonicalPartner;
      conv.unread = 0;
      conv.isMinimized = false;
      if (resolvedAvatar) conv.avatar = resolvedAvatar;
   }

   if (privatePartnerName) privatePartnerName.textContent = canonicalPartner;
   if (privatePartnerAvatar) privatePartnerAvatar.textContent = conv.avatar;

   // Show window
   privateChatWindow.classList.remove("hidden");

   // Sync video call stage visibility with active private partner
   syncVideoUIForActivePartner();

   // Re-render all messages
   renderAllPrivateMessages(conv.messages);

   // Update minimized dock
   renderPrivateDock();

   privateMsgInput?.focus();
}

function minimizePrivateChat(): void {
   if (!privateChatWindow) return;
   privateChatWindow.classList.add("hidden");
   if (activePrivatePartner) {
      const conv = privateConversations.get(getConvKey(activePrivatePartner));
      if (conv) conv.isMinimized = true;
   }
   renderPrivateDock();
}

function closePrivateChat(): void {
   if (!privateChatWindow) return;
   if (
      activePrivatePartner &&
      videoCallPartner &&
      activePrivatePartner.toLowerCase() === videoCallPartner.toLowerCase()
   ) {
      endVideoCall(true);
   }
   privateChatWindow.classList.add("hidden");
   if (activePrivatePartner) {
      privateConversations.delete(getConvKey(activePrivatePartner));
      activePrivatePartner = null;
   }
   renderPrivateDock();
}

function renderPrivateDock(): void {
   if (!privateDock) return;
   privateDock.innerHTML = "";

   privateConversations.forEach((conv, key) => {
      const partner = conv.partner;
      const isCurrentlyOpen =
         activePrivatePartner &&
         activePrivatePartner.toLowerCase() === key &&
         privateChatWindow &&
         !privateChatWindow.classList.contains("hidden");

      if (!isCurrentlyOpen) {
         const pill = document.createElement("div");
         pill.className = "private-dock-pill";
         pill.innerHTML = `
            <span><i class="fas fa-lock"></i> ${conv.avatar} ${escapeHtml(partner)}</span>
            ${conv.unread > 0 ? `<span class="unread-badge">${conv.unread}</span>` : ""}
            <button type="button" class="dock-close-btn" title="Cerrar">&times;</button>
         `;

         pill.addEventListener("click", (e) => {
            const target = e.target as HTMLElement;
            if (target.classList.contains("dock-close-btn")) {
               e.stopPropagation();
               privateConversations.delete(key);
               if (activePrivatePartner && getConvKey(activePrivatePartner) === key) {
                  activePrivatePartner = null;
               }
               renderPrivateDock();
            } else {
               openPrivateChat(partner, conv.avatar);
            }
         });

         privateDock.appendChild(pill);
      }
   });
}

function renderAllPrivateMessages(messages: Message[]): void {
   if (!privateChatMessages) return;
   const intro = privateChatMessages.querySelector(".private-intro-notice");
   privateChatMessages.innerHTML = "";
   if (intro) {
      privateChatMessages.appendChild(intro);
   }

   messages.forEach((msg) => {
      appendPrivateMessageDOM(msg);
   });
   privateChatMessages.scrollTop = privateChatMessages.scrollHeight;
}

function appendPrivateMessageDOM(message: Message): void {
   if (!privateChatMessages) return;
   const div = document.createElement("div");
   div.classList.add("message");

   const isSelf = message.username.toLowerCase() === username.toLowerCase();
   if (isSelf) {
      div.classList.add("message-self");
   }

   const userAvatar = message.avatar || (isSelf ? avatar : "👦");

   let imageMarkup = "";
   if (message.image) {
      imageMarkup = `
         <div class="message-photo-wrapper">
            <img src="${message.image}" class="chat-photo-thumb" alt="Foto privada (clic para ampliar)" />
            <span class="photo-click-hint"><i class="fas fa-search-plus"></i> Clic para ver completa</span>
         </div>
      `;
   }

   let textMarkup = "";
   if (message.text && message.text.trim()) {
      textMarkup = `<p class="text">${escapeHtml(message.text)}</p>`;
   }

   div.innerHTML = `
      <div class="message-header">
         <div class="meta">
            <span class="avatar-badge">${userAvatar}</span>
            <span class="author-name">${escapeHtml(message.username)}</span>
            <span class="time">${message.time}</span>
         </div>
         <div class="tags-container">
            <span class="private-tag"><i class="fas fa-lock"></i> Privado</span>
         </div>
      </div>
      ${imageMarkup}
      ${textMarkup}
   `;

   const photoImg = div.querySelector(".chat-photo-thumb") as HTMLImageElement | null;
   if (photoImg && lightboxModal && lightboxImg) {
      photoImg.addEventListener("click", () => {
         lightboxImg.src = photoImg.src;
         lightboxModal.classList.remove("hidden");
      });
   }

   privateChatMessages.appendChild(div);
   privateChatMessages.scrollTop = privateChatMessages.scrollHeight;
}

// ============================================
// Recipient Selection & Private Chat Handler
// ============================================

if (recipientSelect) {
   recipientSelect.addEventListener("change", () => {
      const selectedUser = recipientSelect.value;
      if (selectedUser && selectedUser !== "ALL") {
         openPrivateChat(selectedUser);
         recipientSelect.value = "ALL";
      }
      updateRecipientUI();
   });
}

function updateRecipientUI(): void {
   if (!recipientSelect || !privateBadge) return;
   const selectedUser = recipientSelect.value;
   if (selectedUser && selectedUser !== "ALL") {
      privateBadge.classList.remove("hidden");
      privateBadge.innerHTML = `<i class="fas fa-lock"></i> Privado con: <strong>${escapeHtml(selectedUser)}</strong>`;
      msgInput.placeholder = `Mensaje privado para ${selectedUser}...`;
   } else {
      privateBadge.classList.add("hidden");
      msgInput.placeholder = "Escribe un mensaje en la sala...";
   }
}

// ============================================
// Sound Notification System (Web Audio API)
// ============================================

function getAudioContext(): AudioContext | null {
   if (!audioCtx) {
      const AudioContextClass = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioContextClass) {
         audioCtx = new AudioContextClass();
      }
   }
   if (audioCtx && audioCtx.state === "suspended") {
      audioCtx.resume();
   }
   return audioCtx;
}

// Unlock audio context on user interaction
document.addEventListener("click", () => {
   if (!audioCtx) {
      getAudioContext();
   }
}, { once: true });

function updateSoundButtonUI(): void {
   if (!toggleSoundBtn || !soundIcon) return;
   if (soundEnabled) {
      toggleSoundBtn.classList.remove("muted");
      toggleSoundBtn.title = "Sonido activado (clic para silenciar)";
      soundIcon.className = "fas fa-volume-up";
   } else {
      toggleSoundBtn.classList.add("muted");
      toggleSoundBtn.title = "Sonido silenciado (clic para activar)";
      soundIcon.className = "fas fa-volume-mute";
   }
}

updateSoundButtonUI();

if (toggleSoundBtn) {
   toggleSoundBtn.addEventListener("click", () => {
      soundEnabled = !soundEnabled;
      localStorage.setItem("maniachat_sound", String(soundEnabled));
      updateSoundButtonUI();
      if (soundEnabled) {
         playNotificationSound(false);
      }
   });
}

/**
 * Play gentle notification sound (synthesized with Web Audio API)
 * @param isPrivateOrMention If true, plays an elevated double chime
 */
function playNotificationSound(isPrivateOrMention: boolean = false): void {
   if (!soundEnabled) return;
   const ctx = getAudioContext();
   if (!ctx) return;

   const now = ctx.currentTime;

   if (isPrivateOrMention) {
      // Pleasant dual-tone bell chime for Private messages and @mentions (E5 -> A5)
      const osc1 = ctx.createOscillator();
      const gain1 = ctx.createGain();
      osc1.type = "sine";
      osc1.frequency.setValueAtTime(659.25, now);
      gain1.gain.setValueAtTime(0, now);
      gain1.gain.linearRampToValueAtTime(0.2, now + 0.02);
      gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      osc1.connect(gain1);
      gain1.connect(ctx.destination);
      osc1.start(now);
      osc1.stop(now + 0.13);

      const osc2 = ctx.createOscillator();
      const gain2 = ctx.createGain();
      osc2.type = "sine";
      osc2.frequency.setValueAtTime(880, now + 0.1);
      gain2.gain.setValueAtTime(0, now + 0.1);
      gain2.gain.linearRampToValueAtTime(0.24, now + 0.12);
      gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
      osc2.connect(gain2);
      gain2.connect(ctx.destination);
      osc2.start(now + 0.1);
      osc2.stop(now + 0.34);
   } else {
      // Gentle water-drop / bubble pop for room messages
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(460, now);
      osc.frequency.exponentialRampToValueAtTime(780, now + 0.07);

      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(0.18, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.16);
   }
}

// ============================================
// Socket.IO Communication
// ============================================

const socket = io();

// Join room with username, room and avatar
if (username && room) {
   socket.emit("joinRoom", { username, room, avatar });
}

// Handle username error
socket.on("usernameError", (msg: string) => {
   const banner = document.createElement("div");
   banner.style.position = "fixed";
   banner.style.top = "20px";
   banner.style.left = "50%";
   banner.style.transform = "translateX(-50%)";
   banner.style.backgroundColor = "#d9534f";
   banner.style.color = "#ffffff";
   banner.style.padding = "12px 24px";
   banner.style.borderRadius = "6px";
   banner.style.boxShadow = "0 4px 12px rgba(0,0,0,0.3)";
   banner.style.zIndex = "9999";
   banner.style.fontSize = "16px";
   banner.textContent = msg;
   document.body.appendChild(banner);
   setTimeout(() => {
      window.location.href = "/";
   }, 2000);
});

// Handle room users update
socket.on("roomUsers", (data: RoomUsersData) => {
   currentActiveUsers = data.users;
   outputRoomName(data.room);
   outputUsers(data.users);
   updateRecipientOptions(data.users);
});

// Handle incoming messages
socket.on("message", (message: Message) => {
   const isSelf = message.username.toLowerCase() === username.toLowerCase();
   const isBot = message.username.toLowerCase().includes("bot");

   // Dedicated Private Chat Window Routing
   if (message.isPrivate) {
      const partner = isSelf ? (message.recipient || "") : message.username;
      if (!partner) return;

      const convKey = getConvKey(partner);
      let conv = privateConversations.get(convKey);
      if (!conv) {
         const partnerUser = currentActiveUsers.find(
            (u) => u.username.toLowerCase() === convKey
         );
         const partnerAvatar = partnerUser ? (partnerUser.avatar || "👦") : (message.avatar || "👦");
         conv = {
            partner: partnerUser ? partnerUser.username : partner,
            avatar: partnerAvatar,
            messages: [],
            unread: 0,
            isMinimized: false,
         };
         privateConversations.set(convKey, conv);
      }

      conv.messages.push(message);

      const isCurrentWindowOpen =
         activePrivatePartner &&
         activePrivatePartner.toLowerCase() === convKey &&
         privateChatWindow &&
         !privateChatWindow.classList.contains("hidden");

      if (isCurrentWindowOpen) {
         appendPrivateMessageDOM(message);
      } else {
         if (!isSelf) {
            conv.unread++;
         }
         // Open the private window automatically on incoming or newly initiated private chat
         openPrivateChat(conv.partner, conv.avatar);
      }

      // Play private chime
      if (!isSelf) {
         playNotificationSound(true);
      }

      // Keep private messages strictly in the private window, do not clutter the public room
      return;
   }

   // Public room messages
   outputMessage(message);
   chatMessages.scrollTop = chatMessages.scrollHeight;

   // Play notification sound on incoming messages from others
   if (!isSelf && !isBot) {
      const mentionRegex = new RegExp(`@${username}\\b`, "i");
      const isMentioned = !!(message.text && mentionRegex.test(message.text));
      playNotificationSound(isMentioned);
   }
});

// Handle general room chat form submit (Text only)
chatForm.addEventListener("submit", (e: SubmitEvent) => {
   e.preventDefault();

   const msg = msgInput.value.trim();
   if (!msg) return;

   const recipient = recipientSelect ? recipientSelect.value : "ALL";

   socket.emit("chatMessage", {
      content: msg,
      recipient: recipient && recipient !== "ALL" ? recipient : undefined,
   });

   msgInput.value = "";
   msgInput.focus();
});

// ============================================
// DOM Output Helpers
// ============================================

/**
 * Output message to chat window
 */
function outputMessage(message: Message): void {
   const div = document.createElement("div");
   div.classList.add("message");

   const isSelf = message.username.toLowerCase() === username.toLowerCase();
   if (isSelf) {
      div.classList.add("message-self");
   }

   const userAvatar = message.avatar || (message.username.includes("Bot") ? "🤖" : "👦");

   // Check if this message mentions the current user
   const mentionRegex = new RegExp(`@${username}\\b`, "i");
   const isMentioned = !isSelf && message.text && mentionRegex.test(message.text);

   if (isMentioned) {
      div.classList.add("message-mentioned");
   }

   // Format private message banner
   let privateTag = "";
   if (message.isPrivate) {
      div.classList.add("message-private");
      if (isSelf) {
         privateTag = `<span class="private-tag"><i class="fas fa-lock"></i> Privado para @${message.recipient}</span>`;
      } else {
         privateTag = `<span class="private-tag"><i class="fas fa-lock"></i> Mensaje Privado</span>`;
      }
   }

   // Mention tag
   let mentionTag = "";
   if (isMentioned) {
      mentionTag = `<span class="mention-tag"><i class="fas fa-at"></i> Te mencionaron</span>`;
   }

   // Optional attached photo
   let imageMarkup = "";
   if (message.image) {
      imageMarkup = `
         <div class="message-photo-wrapper">
            <img src="${message.image}" class="chat-photo-thumb" alt="Foto adjunta (clic para ampliar)" />
            <span class="photo-click-hint"><i class="fas fa-search-plus"></i> Clic para ver completa</span>
         </div>
      `;
   }

   // Optional text body
   let textMarkup = "";
   if (message.text && message.text.trim()) {
      const formattedText = escapeHtml(message.text).replace(
         /@([a-zA-Z0-9_-]+)/g,
         '<span class="user-mention">@$1</span>'
      );
      textMarkup = `<p class="text">${formattedText}</p>`;
   }

   div.innerHTML = `
      <div class="message-header">
         <div class="meta">
            <span class="avatar-badge">${userAvatar}</span>
            <span class="author-name">${escapeHtml(message.username)}</span>
            <span class="time">${message.time}</span>
         </div>
         <div class="tags-container">
            ${privateTag}
            ${mentionTag}
         </div>
      </div>
      ${imageMarkup}
      ${textMarkup}
   `;

   // Add lightbox click handler to the photo
   const photoImg = div.querySelector(".chat-photo-thumb") as HTMLImageElement | null;
   if (photoImg && lightboxModal && lightboxImg) {
      photoImg.addEventListener("click", () => {
         lightboxImg.src = photoImg.src;
         lightboxModal.classList.remove("hidden");
      });
   }

   chatMessages.appendChild(div);
}

/**
 * Escape HTML to prevent XSS injection
 */
function escapeHtml(str: string): string {
   const div = document.createElement("div");
   div.textContent = str;
   return div.innerHTML;
}

/**
 * Output room name
 */
function outputRoomName(roomNameValue: string): void {
   roomName.textContent = roomNameValue;
}

/**
 * Output active users in sidebar
 */
function outputUsers(users: Array<RoomUser>): void {
   userList.innerHTML = users
      .map((u) => {
         const isMe = u.username.toLowerCase() === username.toLowerCase();
         const uAvatar = u.avatar || "👦";
         return `
            <li class="user-list-item ${isMe ? 'user-me' : ''}" data-username="${escapeHtml(u.username)}">
               <span class="user-avatar-icon">${uAvatar}</span>
               <span class="user-name-text">${escapeHtml(u.username)} ${isMe ? '<small>(Tú)</small>' : ''}</span>
               ${!isMe ? `<button type="button" class="quick-mention-btn" title="Hablar en privado o mencionar"><i class="fas fa-lock"></i></button>` : ''}
            </li>
         `;
      })
      .join("");

   if (usersCountBadge) {
      usersCountBadge.textContent = String(users.length);
   }

   // Add click handlers on users to open dedicated private chat window
   userList.querySelectorAll(".user-list-item").forEach((item) => {
      item.addEventListener("click", () => {
         const targetUsername = (item as HTMLElement).dataset.username;
         if (!targetUsername || targetUsername.toLowerCase() === username.toLowerCase()) return;

         const avatarSpan = item.querySelector(".user-avatar-icon");
         const targetAvatar = avatarSpan ? avatarSpan.textContent?.trim() : "👦";

         openPrivateChat(targetUsername, targetAvatar);

         // If on mobile, close sidebar after selecting
         if (chatSidebar && chatSidebar.classList.contains("show-mobile")) {
            chatSidebar.classList.remove("show-mobile");
         }
      });
   });
}

/**
 * Update recipient selector options
 */
function updateRecipientOptions(users: Array<RoomUser>): void {
   if (!recipientSelect) return;
   const currentVal = recipientSelect.value;

   // Rebuild options
   const options = ['<option value="ALL">👥 Todos en la sala</option>'];
   users.forEach((u) => {
      if (u.username.toLowerCase() !== username.toLowerCase()) {
         options.push(
            `<option value="${escapeHtml(u.username)}">🔒 Privado con: ${u.avatar || '👦'} ${escapeHtml(u.username)}</option>`
         );
      }
   });

   recipientSelect.innerHTML = options.join("");

   // Restore previous selection if user is still present
   if (users.some((u) => u.username === currentVal)) {
      recipientSelect.value = currentVal;
   } else {
      recipientSelect.value = "ALL";
   }

   updateRecipientUI();
}

// ============================================
// Private 1-on-1 Video Call (WebRTC P2P)
// ============================================

const RTC_CONFIG: RTCConfiguration = {
   iceServers: [
      { urls: "stun:stun.l.google.com:19302" },
      { urls: "stun:stun1.l.google.com:19302" },
      { urls: "stun:stun2.l.google.com:19302" },
   ],
};

let videoCallPartner: string | null = null;
let incomingCallFrom: { username: string; avatar: string } | null = null;
let peerConnection: RTCPeerConnection | null = null;
let localStream: MediaStream | null = null;
let pendingIceCandidates: RTCIceCandidateInit[] = [];
let isMicMuted = false;
let isCamOff = false;
let isVideoExpanded = false;
let currentFacingMode: "user" | "environment" = "user";

function appendPrivateCallSystemNote(text: string): void {
   if (!privateChatMessages) return;
   const note = document.createElement("div");
   note.className = "private-call-system-note";
   note.textContent = text;
   privateChatMessages.appendChild(note);
   privateChatMessages.scrollTop = privateChatMessages.scrollHeight;
}

function setVideoStatus(label: string, connected: boolean = false): void {
   if (videoCallStatusText) videoCallStatusText.textContent = label;
   if (videoCallStatus) {
      videoCallStatus.classList.toggle("connected", connected);
   }
}

function updateVideoControlButtons(): void {
   if (toggleMicBtn) {
      toggleMicBtn.classList.toggle("off", isMicMuted);
      toggleMicBtn.innerHTML = isMicMuted
         ? '<i class="fas fa-microphone-slash"></i>'
         : '<i class="fas fa-microphone"></i>';
   }
   if (toggleCamBtn) {
      toggleCamBtn.classList.toggle("off", isCamOff);
      toggleCamBtn.innerHTML = isCamOff
         ? '<i class="fas fa-video-slash"></i>'
         : '<i class="fas fa-video"></i>';
   }
   if (expandVideoBtn) {
      expandVideoBtn.innerHTML = isVideoExpanded
         ? '<i class="fas fa-compress"></i>'
         : '<i class="fas fa-expand"></i>';
   }
   if (privateVideoBtn) {
      const isCallWithActivePartner =
         !!videoCallPartner &&
         !!activePrivatePartner &&
         videoCallPartner.toLowerCase() === activePrivatePartner.toLowerCase();
      privateVideoBtn.classList.toggle("in-call", isCallWithActivePartner);
      privateVideoBtn.title = isCallWithActivePartner
         ? "Finalizar videollamada"
         : "Iniciar videollamada privada";
   }
}

function syncVideoUIForActivePartner(): void {
   if (!privateVideoArea || !privateChatWindow) return;
   const isCallWithActive =
      !!videoCallPartner &&
      !!activePrivatePartner &&
      videoCallPartner.toLowerCase() === activePrivatePartner.toLowerCase();

   privateVideoArea.classList.toggle("hidden", !isCallWithActive);
   privateChatWindow.classList.toggle("video-active", isCallWithActive);
   if (!isCallWithActive) {
      privateChatWindow.classList.remove("video-expanded");
   } else if (isVideoExpanded) {
      privateChatWindow.classList.add("video-expanded");
   }
   updateVideoControlButtons();
}

function hideIncomingCallBanner(): void {
   if (incomingCallBanner) incomingCallBanner.classList.add("hidden");
   incomingCallFrom = null;
}

async function acquireLocalMedia(): Promise<MediaStream | null> {
   if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      appendPrivateCallSystemNote("Tu navegador no soporta cámara en esta conexión (se requiere HTTPS).");
      return null;
   }

   try {
      const stream = await navigator.mediaDevices.getUserMedia({
         video: {
            width: { ideal: 640 },
            height: { ideal: 480 },
            frameRate: { ideal: 24, max: 30 },
            facingMode: currentFacingMode,
         },
         audio: {
            echoCancellation: true,
            noiseSuppression: true,
         },
      });
      return stream;
   } catch (_err) {
      // Fallback: try video-only in case user has no microphone
      try {
         const videoOnlyStream = await navigator.mediaDevices.getUserMedia({
            video: {
               width: { ideal: 640 },
               height: { ideal: 480 },
               frameRate: { ideal: 24, max: 30 },
            },
            audio: false,
         });
         isMicMuted = true;
         return videoOnlyStream;
      } catch (_fallbackErr) {
         appendPrivateCallSystemNote("No se pudo acceder a la cámara o micrófono. Revisa los permisos del navegador.");
         return null;
      }
   }
}

function createPeerConnection(partnerName: string): RTCPeerConnection {
   if (peerConnection) {
      peerConnection.close();
   }

   const pc = new RTCPeerConnection(RTC_CONFIG);
   peerConnection = pc;

   if (localStream) {
      localStream.getTracks().forEach((track) => {
         pc.addTrack(track, localStream!);
      });
   }

   pc.onicecandidate = (event) => {
      if (event.candidate && videoCallPartner) {
         socket.emit("videoCallIceCandidate", {
            recipient: partnerName,
            candidate: event.candidate.toJSON(),
         });
      }
   };

   pc.ontrack = (event) => {
      const [stream] = event.streams;
      if (remoteVideo && stream) {
         remoteVideo.srcObject = stream;
         remoteVideo.play().catch(() => {});
         if (remoteVideoPlaceholder) {
            remoteVideoPlaceholder.classList.add("hidden");
         }
         setVideoStatus("En vivo", true);
      }
   };

   pc.onconnectionstatechange = () => {
      if (!peerConnection) return;
      const state = pc.connectionState;
      if (state === "connected") {
         setVideoStatus("En vivo", true);
         if (remoteVideoPlaceholder) {
            remoteVideoPlaceholder.classList.add("hidden");
         }
      } else if (state === "connecting") {
         setVideoStatus("Conectando...", false);
      } else if (state === "failed") {
         endVideoCall(true, "No se pudo conectar la videollamada (red restringida o desconexión).");
      } else if (state === "disconnected") {
         setVideoStatus("Reconectando...", false);
      }
   };

   return pc;
}

async function flushPendingIceCandidates(): Promise<void> {
   if (!peerConnection || !peerConnection.remoteDescription) return;
   const queued = [...pendingIceCandidates];
   pendingIceCandidates = [];
   for (const candidate of queued) {
      try {
         await peerConnection.addIceCandidate(new RTCIceCandidate(candidate));
      } catch (_err) {
         // Ignore stale ICE candidates
      }
   }
}

function endVideoCall(notifyServer: boolean, noteText?: string): void {
   const previousPartner = videoCallPartner;

   if (notifyServer && previousPartner) {
      socket.emit("videoCallEnd", { recipient: previousPartner });
   }

   if (peerConnection) {
      peerConnection.ontrack = null;
      peerConnection.onicecandidate = null;
      peerConnection.onconnectionstatechange = null;
      peerConnection.close();
      peerConnection = null;
   }

   if (localStream) {
      localStream.getTracks().forEach((track) => track.stop());
      localStream = null;
   }

   if (localVideo) localVideo.srcObject = null;
   if (remoteVideo) remoteVideo.srcObject = null;

   if (remoteVideoPlaceholder) remoteVideoPlaceholder.classList.remove("hidden");
   if (remoteVideoPlaceholderText) remoteVideoPlaceholderText.textContent = "Esperando respuesta...";

   videoCallPartner = null;
   pendingIceCandidates = [];
   isMicMuted = false;
   isCamOff = false;
   isVideoExpanded = false;

   if (privateChatWindow) {
      privateChatWindow.classList.remove("video-active", "video-expanded");
   }
   if (privateVideoArea) {
      privateVideoArea.classList.add("hidden");
   }

   updateVideoControlButtons();

   if (noteText) {
      appendPrivateCallSystemNote(noteText);
   }
}

async function startOutgoingVideoCall(): Promise<void> {
   if (!activePrivatePartner) return;

   // Clicking camera button again during active call ends it
   if (videoCallPartner && videoCallPartner.toLowerCase() === activePrivatePartner.toLowerCase()) {
      endVideoCall(true, "Finalizaste la videollamada.");
      return;
   }

   if (videoCallPartner) {
      appendPrivateCallSystemNote(`Ya tienes una videollamada activa con ${videoCallPartner}.`);
      return;
   }

   const targetPartner = activePrivatePartner;
   const stream = await acquireLocalMedia();
   if (!stream) return;

   localStream = stream;
   videoCallPartner = targetPartner;
   isMicMuted = stream.getAudioTracks().length === 0;
   isCamOff = false;

   if (localVideo) {
      localVideo.srcObject = stream;
      localVideo.play().catch(() => {});
   }

   if (remoteVideoPlaceholder) remoteVideoPlaceholder.classList.remove("hidden");
   if (remoteVideoPlaceholderText) {
      remoteVideoPlaceholderText.textContent = `Llamando a ${targetPartner}...`;
   }
   setVideoStatus("Llamando...", false);
   syncVideoUIForActivePartner();

   socket.emit("videoCallRequest", { recipient: targetPartner });
}

// Button listeners for video calls
if (privateVideoBtn) {
   privateVideoBtn.addEventListener("click", () => {
      startOutgoingVideoCall();
   });
}

if (endVideoBtn) {
   endVideoBtn.addEventListener("click", () => {
      endVideoCall(true, "Finalizaste la videollamada.");
   });
}

if (toggleMicBtn) {
   toggleMicBtn.addEventListener("click", () => {
      if (!localStream) return;
      const audioTracks = localStream.getAudioTracks();
      if (audioTracks.length === 0) return;
      isMicMuted = !isMicMuted;
      audioTracks.forEach((t) => {
         t.enabled = !isMicMuted;
      });
      updateVideoControlButtons();
   });
}

if (toggleCamBtn) {
   toggleCamBtn.addEventListener("click", () => {
      if (!localStream) return;
      const videoTracks = localStream.getVideoTracks();
      if (videoTracks.length === 0) return;
      isCamOff = !isCamOff;
      videoTracks.forEach((t) => {
         t.enabled = !isCamOff;
      });
      updateVideoControlButtons();
   });
}

if (switchCamBtn) {
   switchCamBtn.addEventListener("click", async () => {
      if (!localStream || !navigator.mediaDevices?.getUserMedia) return;
      const nextMode: "user" | "environment" =
         currentFacingMode === "user" ? "environment" : "user";
      try {
         const newStream = await navigator.mediaDevices.getUserMedia({
            video: {
               width: { ideal: 640 },
               height: { ideal: 480 },
               frameRate: { ideal: 24, max: 30 },
               facingMode: nextMode,
            },
            audio: false,
         });
         const newVideoTrack = newStream.getVideoTracks()[0];
         if (!newVideoTrack) return;

         const oldVideoTrack = localStream.getVideoTracks()[0];
         if (peerConnection) {
            const sender = peerConnection
               .getSenders()
               .find((s) => s.track && s.track.kind === "video");
            if (sender) {
               await sender.replaceTrack(newVideoTrack);
            }
         }

         if (oldVideoTrack) {
            oldVideoTrack.stop();
            localStream.removeTrack(oldVideoTrack);
         }
         localStream.addTrack(newVideoTrack);
         newVideoTrack.enabled = !isCamOff;
         currentFacingMode = nextMode;

         if (localVideo) {
            localVideo.srcObject = localStream;
            localVideo.style.transform = nextMode === "user" ? "scaleX(-1)" : "none";
         }
      } catch (_err) {
         // Device has only one camera; ignore gracefully
      }
   });
}

if (expandVideoBtn) {
   expandVideoBtn.addEventListener("click", () => {
      isVideoExpanded = !isVideoExpanded;
      if (privateChatWindow) {
         privateChatWindow.classList.toggle("video-expanded", isVideoExpanded);
      }
      updateVideoControlButtons();
   });
}

if (acceptCallBtn) {
   acceptCallBtn.addEventListener("click", async () => {
      if (!incomingCallFrom) return;
      const { username: callerName, avatar: callerAvatar } = incomingCallFrom;
      hideIncomingCallBanner();

      openPrivateChat(callerName, callerAvatar);

      const stream = await acquireLocalMedia();
      if (!stream) {
         socket.emit("videoCallReject", { recipient: callerName, reason: "media_error" });
         return;
      }

      localStream = stream;
      videoCallPartner = callerName;
      isMicMuted = stream.getAudioTracks().length === 0;
      isCamOff = false;

      if (localVideo) {
         localVideo.srcObject = stream;
         localVideo.play().catch(() => {});
      }

      if (remoteVideoPlaceholder) remoteVideoPlaceholder.classList.remove("hidden");
      if (remoteVideoPlaceholderText) {
         remoteVideoPlaceholderText.textContent = `Conectando con ${callerName}...`;
      }
      setVideoStatus("Conectando...", false);
      syncVideoUIForActivePartner();

      createPeerConnection(callerName);
      socket.emit("videoCallAccept", { recipient: callerName });
   });
}

if (rejectCallBtn) {
   rejectCallBtn.addEventListener("click", () => {
      if (!incomingCallFrom) return;
      socket.emit("videoCallReject", {
         recipient: incomingCallFrom.username,
         reason: "declined",
      });
      hideIncomingCallBanner();
   });
}

// Socket.IO WebRTC Signaling Listeners
socket.on("videoCallIncoming", (data: { from: string; avatar?: string }) => {
   if (videoCallPartner) {
      socket.emit("videoCallReject", { recipient: data.from, reason: "busy" });
      return;
   }
   incomingCallFrom = {
      username: data.from,
      avatar: data.avatar || "👦",
   };
   if (incomingCallName) incomingCallName.textContent = data.from;
   if (incomingCallAvatar) incomingCallAvatar.textContent = incomingCallFrom.avatar;
   if (incomingCallBanner) incomingCallBanner.classList.remove("hidden");
   playNotificationSound(true);
});

socket.on("videoCallAccepted", async (data: { from: string }) => {
   if (!videoCallPartner || videoCallPartner.toLowerCase() !== data.from.toLowerCase()) return;

   setVideoStatus("Conectando...", false);
   if (remoteVideoPlaceholderText) {
      remoteVideoPlaceholderText.textContent = `Conectando con ${data.from}...`;
   }

   try {
      const pc = createPeerConnection(data.from);
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      socket.emit("videoCallOffer", {
         recipient: data.from,
         sdp: offer,
      });
   } catch (_err) {
      endVideoCall(true, "Error al iniciar la conexión de video.");
   }
});

socket.on("videoCallRejected", (data: { from: string; reason?: string }) => {
   if (incomingCallFrom && incomingCallFrom.username.toLowerCase() === data.from.toLowerCase()) {
      hideIncomingCallBanner();
   }
   if (videoCallPartner && videoCallPartner.toLowerCase() === data.from.toLowerCase()) {
      const msg =
         data.reason === "media_error"
            ? `${data.from} no pudo activar su cámara.`
            : `${data.from} rechazó la videollamada.`;
      endVideoCall(false, msg);
   }
});

socket.on("videoCallOffer", async (data: { from: string; sdp: RTCSessionDescriptionInit }) => {
   if (!videoCallPartner || videoCallPartner.toLowerCase() !== data.from.toLowerCase()) return;

   try {
      const pc = peerConnection ?? createPeerConnection(data.from);
      await pc.setRemoteDescription(new RTCSessionDescription(data.sdp));
      await flushPendingIceCandidates();

      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      socket.emit("videoCallAnswer", {
         recipient: data.from,
         sdp: answer,
      });
   } catch (_err) {
      endVideoCall(true, "Error al aceptar la conexión de video.");
   }
});

socket.on("videoCallAnswer", async (data: { from: string; sdp: RTCSessionDescriptionInit }) => {
   if (!peerConnection || !videoCallPartner || videoCallPartner.toLowerCase() !== data.from.toLowerCase()) {
      return;
   }
   try {
      await peerConnection.setRemoteDescription(new RTCSessionDescription(data.sdp));
      await flushPendingIceCandidates();
   } catch (_err) {
      endVideoCall(true, "Error al completar la conexión de video.");
   }
});

socket.on("videoCallIceCandidate", async (data: { from: string; candidate: RTCIceCandidateInit }) => {
   if (!videoCallPartner || videoCallPartner.toLowerCase() !== data.from.toLowerCase()) return;
   if (peerConnection && peerConnection.remoteDescription) {
      try {
         await peerConnection.addIceCandidate(new RTCIceCandidate(data.candidate));
      } catch (_err) {
         // Ignore malformed/late candidate
      }
   } else {
      pendingIceCandidates.push(data.candidate);
   }
});

socket.on("videoCallEnded", (data: { from: string; reason?: string }) => {
   if (incomingCallFrom && incomingCallFrom.username.toLowerCase() === data.from.toLowerCase()) {
      hideIncomingCallBanner();
   }
   if (videoCallPartner && videoCallPartner.toLowerCase() === data.from.toLowerCase()) {
      const msg =
         data.reason === "disconnected"
            ? `${data.from} se desconectó y la videollamada finalizó.`
            : `${data.from} finalizó la videollamada.`;
      endVideoCall(false, msg);
   }
});

socket.on("videoCallError", (data: { message: string }) => {
   if (videoCallPartner) {
      endVideoCall(false, data.message);
   } else {
      appendPrivateCallSystemNote(data.message);
   }
});

window.addEventListener("beforeunload", () => {
   if (videoCallPartner) {
      socket.emit("videoCallEnd", { recipient: videoCallPartner });
   }
   if (localStream) {
      localStream.getTracks().forEach((track) => track.stop());
   }
});
