"use strict";
/**
 * ManiaChat Client-side Application
 * Handles Socket.IO communication, Emojis, Avatars, Mentions, Private Messaging & Photo Sharing
 */
// DOM Elements
const chatForm = document.getElementById("chat-form");
const chatMessages = document.querySelector(".chat-messages");
const roomName = document.getElementById("room-name");
const userList = document.getElementById("users");
const msgInput = document.getElementById("msg");
// Navigation & Sidebar Elements
const toggleSidebarBtn = document.getElementById("toggle-sidebar-btn");
const closeSidebarBtn = document.getElementById("close-sidebar-btn");
const chatSidebar = document.getElementById("chat-sidebar");
const usersCountBadge = document.getElementById("users-count-badge");
// Emoji & Private Message Elements
const emojiBtn = document.getElementById("emoji-btn");
const emojiPicker = document.getElementById("emoji-picker");
const closeEmojiPicker = document.getElementById("close-emoji-picker");
const emojiGrid = document.getElementById("emoji-grid");
const recipientSelect = document.getElementById("recipient-select");
const privateBadge = document.getElementById("private-badge");
// Lightbox Modal Elements
const lightboxModal = document.getElementById("lightbox-modal");
const lightboxImg = document.getElementById("lightbox-img");
const closeLightbox = document.getElementById("close-lightbox");
const lightboxOverlay = document.getElementById("lightbox-overlay");
// Sound Notification Elements & State
const toggleSoundBtn = document.getElementById("toggle-sound-btn");
const soundIcon = document.getElementById("sound-icon");
let soundEnabled = localStorage.getItem("maniachat_sound") !== "false";
let audioCtx = null;
// Dedicated Private Chat Window Elements & State
const privateChatWindow = document.getElementById("private-chat-window");
const privatePartnerName = document.getElementById("private-partner-name");
const privatePartnerAvatar = document.getElementById("private-partner-avatar");
const privateChatMessages = document.getElementById("private-chat-messages");
const privateChatForm = document.getElementById("private-chat-form");
const privateMsgInput = document.getElementById("private-msg-input");
const privatePhotoBtn = document.getElementById("private-photo-btn");
const privatePhotoInput = document.getElementById("private-photo-input");
const privateImagePreview = document.getElementById("private-image-preview");
const privatePreviewImg = document.getElementById("private-preview-img");
const privatePreviewName = document.getElementById("private-preview-name");
const privateRemoveImageBtn = document.getElementById("private-remove-image-btn");
const privateEmojiBtn = document.getElementById("private-emoji-btn");
const privateEmojiPicker = document.getElementById("private-emoji-picker");
const closePrivateEmojiPicker = document.getElementById("close-private-emoji-picker");
const privateEmojiGrid = document.getElementById("private-emoji-grid");
const minimizePrivateBtn = document.getElementById("minimize-private-btn");
const closePrivateBtn = document.getElementById("close-private-btn");
const privateDock = document.getElementById("private-dock");
let selectedPrivateImageData = null;
let activePrivatePartner = null;
const privateConversations = new Map();
let currentActiveUsers = [];
// Get query parameters (username, room, avatar)
const queryParams = Qs.parse(location.search, {
    ignoreQueryPrefix: true,
});
const username = queryParams.username || "";
const room = queryParams.room || "";
const avatar = queryParams.avatar || "👦";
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
function clearPrivateSelectedImage() {
    selectedPrivateImageData = null;
    if (privatePhotoInput)
        privatePhotoInput.value = "";
    if (privateImagePreview)
        privateImagePreview.classList.add("hidden");
}
function handlePrivateImageFile(file) {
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
                }
                else {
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
        img.src = e.target?.result;
    };
    reader.readAsDataURL(file);
}
// Support clipboard paste of images strictly in private chat window
window.addEventListener("paste", (e) => {
    const isPrivateActive = privateChatWindow &&
        !privateChatWindow.classList.contains("hidden") &&
        document.activeElement === privateMsgInput;
    if (!isPrivateActive)
        return;
    const items = e.clipboardData?.items;
    if (!items)
        return;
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
    privatePhotoInput.addEventListener("change", (e) => {
        const target = e.target;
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
document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && lightboxModal && !lightboxModal.classList.contains("hidden")) {
        lightboxModal.classList.add("hidden");
    }
});
// ============================================
// Emoji Picker Implementation
// ============================================
const EMOJI_CATEGORIES = {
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
function renderEmojis(category) {
    if (!emojiGrid)
        return;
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
        if (!emojiPicker.contains(e.target) && e.target !== emojiBtn) {
            emojiPicker.classList.add("hidden");
        }
    });
    // Handle emoji category tabs
    document.querySelectorAll(".emoji-tab-btn").forEach((tab) => {
        tab.addEventListener("click", (e) => {
            e.stopPropagation();
            document.querySelectorAll(".emoji-tab-btn").forEach((t) => t.classList.remove("active"));
            tab.classList.add("active");
            const cat = tab.dataset.cat || "smileys";
            currentCategory = cat;
            renderEmojis(cat);
        });
    });
    // Handle emoji selection
    if (emojiGrid) {
        emojiGrid.addEventListener("click", (e) => {
            e.stopPropagation();
            const target = e.target;
            const emoji = target.dataset.emoji;
            if (!emoji)
                return;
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
function initPrivateEmojiPicker() {
    if (!privateEmojiBtn || !privateEmojiPicker || !privateEmojiGrid)
        return;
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
        if (!privateEmojiPicker.contains(e.target) && e.target !== privateEmojiBtn) {
            privateEmojiPicker.classList.add("hidden");
        }
    });
    document.querySelectorAll(".private-emoji-tab-btn").forEach((btn) => {
        btn.addEventListener("click", (e) => {
            e.stopPropagation();
            document.querySelectorAll(".private-emoji-tab-btn").forEach((b) => b.classList.remove("active"));
            btn.classList.add("active");
            const cat = btn.dataset.cat || "smileys";
            renderPrivateEmojis(cat);
        });
    });
    privateEmojiGrid.addEventListener("click", (e) => {
        e.stopPropagation();
        const target = e.target.closest(".emoji-item");
        if (!target || !privateMsgInput)
            return;
        const emoji = target.dataset.emoji;
        if (!emoji)
            return;
        const startPos = privateMsgInput.selectionStart || privateMsgInput.value.length;
        const endPos = privateMsgInput.selectionEnd || privateMsgInput.value.length;
        const text = privateMsgInput.value;
        privateMsgInput.value = text.substring(0, startPos) + emoji + text.substring(endPos);
        privateMsgInput.focus();
        privateMsgInput.selectionStart = privateMsgInput.selectionEnd = startPos + emoji.length;
    });
}
function renderPrivateEmojis(category) {
    if (!privateEmojiGrid)
        return;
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
    privateChatForm.addEventListener("submit", (e) => {
        e.preventDefault();
        if (!activePrivatePartner)
            return;
        const msg = privateMsgInput.value.trim();
        const hasImage = !!selectedPrivateImageData;
        if (!msg && !hasImage)
            return;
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
function getConvKey(name) {
    return name.trim().toLowerCase();
}
function openPrivateChat(targetUsername, targetAvatar) {
    if (!targetUsername || targetUsername.toLowerCase() === username.toLowerCase())
        return;
    if (!privateChatWindow)
        return;
    // Determine avatar and canonical username casing
    const foundUser = currentActiveUsers.find((u) => u.username.toLowerCase() === targetUsername.toLowerCase());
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
    }
    else {
        conv.partner = canonicalPartner;
        conv.unread = 0;
        conv.isMinimized = false;
        if (resolvedAvatar)
            conv.avatar = resolvedAvatar;
    }
    if (privatePartnerName)
        privatePartnerName.textContent = canonicalPartner;
    if (privatePartnerAvatar)
        privatePartnerAvatar.textContent = conv.avatar;
    // Show window
    privateChatWindow.classList.remove("hidden");
    // Re-render all messages
    renderAllPrivateMessages(conv.messages);
    // Update minimized dock
    renderPrivateDock();
    privateMsgInput?.focus();
}
function minimizePrivateChat() {
    if (!privateChatWindow)
        return;
    privateChatWindow.classList.add("hidden");
    if (activePrivatePartner) {
        const conv = privateConversations.get(getConvKey(activePrivatePartner));
        if (conv)
            conv.isMinimized = true;
    }
    renderPrivateDock();
}
function closePrivateChat() {
    if (!privateChatWindow)
        return;
    privateChatWindow.classList.add("hidden");
    if (activePrivatePartner) {
        privateConversations.delete(getConvKey(activePrivatePartner));
        activePrivatePartner = null;
    }
    renderPrivateDock();
}
function renderPrivateDock() {
    if (!privateDock)
        return;
    privateDock.innerHTML = "";
    privateConversations.forEach((conv, key) => {
        const partner = conv.partner;
        const isCurrentlyOpen = activePrivatePartner &&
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
                const target = e.target;
                if (target.classList.contains("dock-close-btn")) {
                    e.stopPropagation();
                    privateConversations.delete(key);
                    if (activePrivatePartner && getConvKey(activePrivatePartner) === key) {
                        activePrivatePartner = null;
                    }
                    renderPrivateDock();
                }
                else {
                    openPrivateChat(partner, conv.avatar);
                }
            });
            privateDock.appendChild(pill);
        }
    });
}
function renderAllPrivateMessages(messages) {
    if (!privateChatMessages)
        return;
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
function appendPrivateMessageDOM(message) {
    if (!privateChatMessages)
        return;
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
    const photoImg = div.querySelector(".chat-photo-thumb");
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
function updateRecipientUI() {
    if (!recipientSelect || !privateBadge)
        return;
    const selectedUser = recipientSelect.value;
    if (selectedUser && selectedUser !== "ALL") {
        privateBadge.classList.remove("hidden");
        privateBadge.innerHTML = `<i class="fas fa-lock"></i> Privado con: <strong>${escapeHtml(selectedUser)}</strong>`;
        msgInput.placeholder = `Mensaje privado para ${selectedUser}...`;
    }
    else {
        privateBadge.classList.add("hidden");
        msgInput.placeholder = "Escribe un mensaje en la sala...";
    }
}
// ============================================
// Sound Notification System (Web Audio API)
// ============================================
function getAudioContext() {
    if (!audioCtx) {
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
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
function updateSoundButtonUI() {
    if (!toggleSoundBtn || !soundIcon)
        return;
    if (soundEnabled) {
        toggleSoundBtn.classList.remove("muted");
        toggleSoundBtn.title = "Sonido activado (clic para silenciar)";
        soundIcon.className = "fas fa-volume-up";
    }
    else {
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
function playNotificationSound(isPrivateOrMention = false) {
    if (!soundEnabled)
        return;
    const ctx = getAudioContext();
    if (!ctx)
        return;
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
    }
    else {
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
socket.on("usernameError", (msg) => {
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
socket.on("roomUsers", (data) => {
    currentActiveUsers = data.users;
    outputRoomName(data.room);
    outputUsers(data.users);
    updateRecipientOptions(data.users);
});
// Handle incoming messages
socket.on("message", (message) => {
    const isSelf = message.username.toLowerCase() === username.toLowerCase();
    const isBot = message.username.toLowerCase().includes("bot");
    // Dedicated Private Chat Window Routing
    if (message.isPrivate) {
        const partner = isSelf ? (message.recipient || "") : message.username;
        if (!partner)
            return;
        const convKey = getConvKey(partner);
        let conv = privateConversations.get(convKey);
        if (!conv) {
            const partnerUser = currentActiveUsers.find((u) => u.username.toLowerCase() === convKey);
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
        const isCurrentWindowOpen = activePrivatePartner &&
            activePrivatePartner.toLowerCase() === convKey &&
            privateChatWindow &&
            !privateChatWindow.classList.contains("hidden");
        if (isCurrentWindowOpen) {
            appendPrivateMessageDOM(message);
        }
        else {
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
chatForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const msg = msgInput.value.trim();
    if (!msg)
        return;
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
function outputMessage(message) {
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
        }
        else {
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
        const formattedText = escapeHtml(message.text).replace(/@([a-zA-Z0-9_-]+)/g, '<span class="user-mention">@$1</span>');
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
    const photoImg = div.querySelector(".chat-photo-thumb");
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
function escapeHtml(str) {
    const div = document.createElement("div");
    div.textContent = str;
    return div.innerHTML;
}
/**
 * Output room name
 */
function outputRoomName(roomNameValue) {
    roomName.textContent = roomNameValue;
}
/**
 * Output active users in sidebar
 */
function outputUsers(users) {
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
            const targetUsername = item.dataset.username;
            if (!targetUsername || targetUsername.toLowerCase() === username.toLowerCase())
                return;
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
function updateRecipientOptions(users) {
    if (!recipientSelect)
        return;
    const currentVal = recipientSelect.value;
    // Rebuild options
    const options = ['<option value="ALL">👥 Todos en la sala</option>'];
    users.forEach((u) => {
        if (u.username.toLowerCase() !== username.toLowerCase()) {
            options.push(`<option value="${escapeHtml(u.username)}">🔒 Privado con: ${u.avatar || '👦'} ${escapeHtml(u.username)}</option>`);
        }
    });
    recipientSelect.innerHTML = options.join("");
    // Restore previous selection if user is still present
    if (users.some((u) => u.username === currentVal)) {
        recipientSelect.value = currentVal;
    }
    else {
        recipientSelect.value = "ALL";
    }
    updateRecipientUI();
}
//# sourceMappingURL=script.js.map