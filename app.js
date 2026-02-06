// Firebase設定
const firebaseConfig = {
  apiKey: "AIzaSyA2ZKryC91IRbB8o4BA4gJ2UqS3NjAcQSI",
  authDomain: "test-260206-fe98e.firebaseapp.com",
  databaseURL: "https://test-260206-fe98e-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "test-260206-fe98e",
  storageBucket: "test-260206-fe98e.firebasestorage.app",
  messagingSenderId: "434220383383",
  appId: "1:434220383383:web:132bb7daa34de049d33dd2"
};

// Firebase初期化
firebase.initializeApp(firebaseConfig);
const database = firebase.database();

// Get or generate room ID from URL
function getRoomId() {
  const params = new URLSearchParams(window.location.search);
  let roomId = params.get('room');
  if (!roomId) {
    roomId = Math.random().toString(36).substring(2, 10);
    window.history.replaceState({}, '', `?room=${roomId}`);
  }
  return roomId;
}

const roomId = getRoomId();
document.getElementById('room-id').textContent = roomId;

// Database references
const roomRef = database.ref(`rooms/${roomId}`);
const drawingsRef = roomRef.child('drawings');

// Canvas setup
const canvas = document.getElementById('whiteboard');
const ctx = canvas.getContext('2d');

// Set canvas size
function resizeCanvas() {
  const container = document.querySelector('.canvas-container');
  const maxWidth = container.clientWidth - 40;
  const maxHeight = window.innerHeight - 300;

  canvas.width = Math.min(1200, maxWidth);
  canvas.height = Math.min(700, maxHeight);
}

resizeCanvas();
window.addEventListener('resize', resizeCanvas);

// Drawing state
let isDrawing = false;
let lastX = 0;
let lastY = 0;
let currentColor = '#000000';
let currentLineWidth = 3;
let isEraser = false;
let processedKeys = new Set();

// DOM elements
const colorPicker = document.getElementById('color-picker');
const lineWidthSlider = document.getElementById('line-width');
const widthValue = document.getElementById('width-value');
const eraserBtn = document.getElementById('eraser');
const penBtn = document.getElementById('pen');
const clearBtn = document.getElementById('clear-btn');
const copyLinkBtn = document.getElementById('copy-link');
const connectionStatus = document.getElementById('connection-status');

// Event listeners for tools
colorPicker.addEventListener('input', (e) => {
  currentColor = e.target.value;
  if (isEraser) {
    isEraser = false;
    eraserBtn.classList.remove('active');
    penBtn.classList.add('active');
  }
});

lineWidthSlider.addEventListener('input', (e) => {
  currentLineWidth = parseInt(e.target.value);
  widthValue.textContent = currentLineWidth;
});

eraserBtn.addEventListener('click', () => {
  isEraser = true;
  eraserBtn.classList.add('active');
  penBtn.classList.remove('active');
});

penBtn.addEventListener('click', () => {
  isEraser = false;
  penBtn.classList.add('active');
  eraserBtn.classList.remove('active');
});

clearBtn.addEventListener('click', () => {
  if (confirm('本当に全消去しますか？')) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    drawingsRef.remove();
    processedKeys.clear();
  }
});

copyLinkBtn.addEventListener('click', () => {
  const url = window.location.href;
  navigator.clipboard.writeText(url).then(() => {
    const originalText = copyLinkBtn.textContent;
    copyLinkBtn.textContent = '✓ コピーしました！';
    setTimeout(() => {
      copyLinkBtn.textContent = originalText;
    }, 2000);
  });
});

// Get coordinates from event (mouse or touch)
function getCoordinates(e) {
  const rect = canvas.getBoundingClientRect();
  if (e.touches) {
    return {
      x: e.touches[0].clientX - rect.left,
      y: e.touches[0].clientY - rect.top
    };
  }
  return {
    x: e.clientX - rect.left,
    y: e.clientY - rect.top
  };
}

// Drawing functions
function startDrawing(e) {
  e.preventDefault();
  isDrawing = true;
  const coords = getCoordinates(e);
  lastX = coords.x;
  lastY = coords.y;
}

function draw(e) {
  if (!isDrawing) return;
  e.preventDefault();

  const coords = getCoordinates(e);
  const x = coords.x;
  const y = coords.y;

  const drawData = {
    x0: lastX,
    y0: lastY,
    x1: x,
    y1: y,
    color: isEraser ? '#FFFFFF' : currentColor,
    lineWidth: isEraser ? currentLineWidth * 3 : currentLineWidth,
    timestamp: Date.now()
  };

  drawLine(drawData);

  // Send to Firebase
  const newDrawingRef = drawingsRef.push();
  processedKeys.add(newDrawingRef.key);
  newDrawingRef.set(drawData);

  lastX = x;
  lastY = y;
}

function stopDrawing(e) {
  if (e) e.preventDefault();
  isDrawing = false;
}

function drawLine(data) {
  ctx.beginPath();
  ctx.moveTo(data.x0, data.y0);
  ctx.lineTo(data.x1, data.y1);
  ctx.strokeStyle = data.color;
  ctx.lineWidth = data.lineWidth;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.closePath();
}

// Mouse events
canvas.addEventListener('mousedown', startDrawing);
canvas.addEventListener('mousemove', draw);
canvas.addEventListener('mouseup', stopDrawing);
canvas.addEventListener('mouseout', stopDrawing);

// Touch events
canvas.addEventListener('touchstart', startDrawing);
canvas.addEventListener('touchmove', draw);
canvas.addEventListener('touchend', stopDrawing);
canvas.addEventListener('touchcancel', stopDrawing);

// Firebase connection state
const connectedRef = database.ref('.info/connected');
connectedRef.on('value', (snap) => {
  if (snap.val() === true) {
    connectionStatus.textContent = '接続済み';
    connectionStatus.classList.add('connected');
    connectionStatus.classList.remove('disconnected');
  } else {
    connectionStatus.textContent = '切断されました';
    connectionStatus.classList.remove('connected');
    connectionStatus.classList.add('disconnected');
  }
});

// Listen for new drawings from other users
drawingsRef.on('child_added', (snapshot) => {
  const key = snapshot.key;
  if (processedKeys.has(key)) return;

  processedKeys.add(key);
  const data = snapshot.val();
  drawLine(data);
});

// Listen for clear (when all drawings are removed)
drawingsRef.on('value', (snapshot) => {
  if (!snapshot.exists()) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    processedKeys.clear();
  }
});
