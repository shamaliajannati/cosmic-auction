const express = require('express');
const cors = require('cors');
const app = express();
app.use(cors());
app.use(express.json());

const users = [];
const auctions = [];
let userIdCounter = 1;
let auctionIdCounter = 1;

const starNames = [
  "⭐ Sirius", "🌙 Luna", "🪐 Saturn", "✨ Vega", "☄️ Comet", 
  "🌌 Nebula", "🔭 Orion", "💫 Nova", "🌠 Meteor", "🛸 Cosmo",
  "🌟 Polaris", "🌕 Eclipse", "⚡ Quasar", "🌀 Galaxy", "💎 Stardust"
];

function getStarName() {
  return starNames[Math.floor(Math.random() * starNames.length)];
}

app.post('/register', (req, res) => {
  const { username, email, password, anonymous } = req.body;
  const starName = anonymous ? getStarName() : username;
  users.push({ 
    id: userIdCounter++, 
    username, 
    email, 
    password, 
    balance: 5000,
    anonymous,
    starName
  });
  res.json({ success: true, userId: userIdCounter - 1, starName });
});

app.post('/login', (req, res) => {
  const { email, password } = req.body;
  const user = users.find(u => u.email === email && u.password === password);
  if (!user) return res.status(401).json({ error: 'Invalid credentials' });
  res.json({ 
    success: true, 
    userId: user.id, 
    starName: user.anonymous ? user.starName : user.username,
    balance: user.balance
  });
});

app.post('/auctions', (req, res) => {
  const { title, description, startingPrice, duration, userId, isMystery } = req.body;
  const user = users.find(u => u.id === userId);
  if (!user) return res.status(401).json({ error: 'Not authenticated' });
  
  const endsAt = new Date();
  endsAt.setHours(endsAt.getHours() + (duration || 24));
  const sellerName = (isMystery || user.anonymous) ? getStarName() : user.username;
  
  auctions.push({
    id: auctionIdCounter++,
    title,
    description: description || '',
    startingPrice: parseFloat(startingPrice),
    currentPrice: parseFloat(startingPrice),
    sellerId: user.id,
    sellerName,
    endsAt: endsAt.toISOString(),
    isMystery: isMystery || false,
    bids: [],
    createdAt: new Date()
  });
  
  res.json({ success: true, auctionId: auctionIdCounter - 1 });
});

app.post('/bid', (req, res) => {
  const { auctionId, amount, userId } = req.body;
  const auction = auctions.find(a => a.id === auctionId);
  const user = users.find(u => u.id === userId);
  
  if (!auction) return res.status(404).json({ error: 'Auction not found' });
  if (!user) return res.status(401).json({ error: 'Please login to bid' });
  if (new Date(auction.endsAt) < new Date()) return res.status(400).json({ error: 'This auction has ended' });
  if (amount <= auction.currentPrice) return res.status(400).json({ error: `Minimum bid: $${(auction.currentPrice + 1).toFixed(2)}` });
  if (user.balance < amount) return res.status(400).json({ error: `Insufficient balance. You have $${user.balance.toFixed(2)}` });
  if (auction.sellerId === userId) return res.status(400).json({ error: 'You cannot bid on your own item' });
  
  // Refund previous highest bidder
  if (auction.bids.length > 0) {
    const prevBidder = users.find(u => u.id === auction.bids[0].bidderId);
    if (prevBidder) {
      prevBidder.balance += auction.currentPrice;
    }
  }
  
  // Deduct from new bidder
  user.balance -= amount;
  const bidderName = user.anonymous ? getStarName() : user.username;
  auction.bids.unshift({ bidderId: userId, bidderName, amount, time: new Date() });
  auction.currentPrice = amount;
  
  res.json({ success: true, currentPrice: amount, newBalance: user.balance, message: `${bidderName} placed a bid of $${amount}` });
});

app.get('/auctions', (req, res) => {
  const activeAuctions = auctions.filter(a => new Date(a.endsAt) > new Date());
  const result = activeAuctions.map(a => ({
    id: a.id,
    title: a.isMystery ? '⭐ MYSTERY STAR ⭐' : a.title,
    description: a.isMystery ? 'The true identity of this item will be revealed to the winner...' : a.description,
    currentPrice: a.currentPrice,
    sellerName: a.sellerName,
    endsAt: a.endsAt,
    isMystery: a.isMystery,
    bidCount: a.bids.length,
    highestBidder: a.bids.length > 0 && a.isMystery ? '???' : (a.bids[0]?.bidderName || 'No bids yet')
  }));
  res.json({ auctions: result });
});

app.get('/auctions/:id', (req, res) => {
  const auction = auctions.find(a => a.id === parseInt(req.params.id));
  if (!auction) return res.status(404).json({ error: 'Not found' });
  res.json({ auction });
});

app.get('/user/:id', (req, res) => {
  const user = users.find(u => u.id === parseInt(req.params.id));
  if (!user) return res.status(404).json({ error: 'Not found' });
  res.json({ 
    starName: user.anonymous ? user.starName : user.username,
    balance: user.balance,
    totalAuctions: auctions.filter(a => a.sellerId === user.id).length,
    totalBids: auctions.filter(a => a.bids.some(b => b.bidderId === user.id)).length
  });
});

app.get('/', (req, res) => {
  res.send(`
<!DOCTYPE html>
<html>
<head>
    <title>⭐ COSMIC AUCTION HOUSE</title>
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, monospace;
            background: linear-gradient(135deg, #0a0a2a 0%, #0a0a0a 100%);
            color: #eee;
            min-height: 100vh;
        }
        .stars {
            position: fixed;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            pointer-events: none;
            z-index: 0;
        }
        .star {
            position: absolute;
            background: white;
            border-radius: 50%;
            opacity: 0.3;
            animation: twinkle 3s infinite;
        }
        @keyframes twinkle {
            0%, 100% { opacity: 0.1; transform: scale(1); }
            50% { opacity: 0.6; transform: scale(1.2); }
        }
        .container {
            max-width: 1200px;
            margin: 0 auto;
            padding: 20px;
            position: relative;
            z-index: 1;
        }
        h1 {
            text-align: center;
            font-size: 2.2rem;
            margin-bottom: 8px;
            background: linear-gradient(135deg, #ffd700, #ff6b6b, #ffd700);
            -webkit-background-clip: text;
            background-clip: text;
            color: transparent;
            letter-spacing: 2px;
        }
        .sub {
            text-align: center;
            color: #888;
            margin-bottom: 30px;
            font-size: 0.9rem;
        }
        .glass-card {
            background: rgba(10, 10, 30, 0.75);
            backdrop-filter: blur(10px);
            border-radius: 20px;
            padding: 25px;
            margin-bottom: 25px;
            border: 1px solid rgba(255, 215, 0, 0.2);
        }
        .glass-card h3 {
            margin-bottom: 15px;
            color: #ffd700;
            font-size: 1.2rem;
        }
        input, button {
            width: 100%;
            padding: 12px;
            margin: 8px 0;
            background: rgba(0,0,0,0.5);
            border: 1px solid rgba(255, 215, 0, 0.3);
            color: white;
            border-radius: 10px;
            font-size: 14px;
        }
        input:focus {
            outline: none;
            border-color: #ffd700;
        }
        button {
            background: linear-gradient(135deg, #ffd700, #ff8c00);
            color: black;
            font-weight: bold;
            cursor: pointer;
            transition: all 0.2s;
        }
        button:hover {
            transform: translateY(-2px);
            box-shadow: 0 5px 20px rgba(255, 215, 0, 0.3);
        }
        .btn-outline {
            background: transparent;
            border: 1px solid #ffd700;
            color: #ffd700;
        }
        .btn-outline:hover {
            background: rgba(255, 215, 0, 0.1);
            transform: translateY(-2px);
        }
        .auction-grid {
            display: grid;
            grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
            gap: 20px;
            margin-top: 20px;
        }
        .auction-card {
            background: rgba(20, 20, 40, 0.8);
            border-radius: 16px;
            padding: 20px;
            border: 1px solid rgba(255, 215, 0, 0.15);
            transition: all 0.2s;
        }
        .auction-card:hover {
            border-color: #ffd700;
            transform: translateY(-4px);
            box-shadow: 0 10px 25px rgba(0,0,0,0.3);
        }
        .price {
            font-size: 28px;
            color: #ffd700;
            font-weight: bold;
            margin: 10px 0;
        }
        .badge {
            display: inline-block;
            background: rgba(255, 0, 255, 0.2);
            padding: 4px 12px;
            border-radius: 20px;
            font-size: 11px;
            color: #ff69b4;
            margin-bottom: 10px;
        }
        .timer {
            color: #ff6b6b;
            margin: 10px 0;
            font-family: monospace;
            font-size: 14px;
        }
        .balance {
            position: fixed;
            top: 15px;
            right: 15px;
            background: rgba(0,0,0,0.8);
            padding: 8px 18px;
            border-radius: 30px;
            border: 1px solid #ffd700;
            font-size: 14px;
            font-weight: bold;
            z-index: 100;
            backdrop-filter: blur(5px);
        }
        .bid-count {
            font-size: 12px;
            color: #aaa;
            margin-top: 8px;
        }
        .help-text {
            font-size: 12px;
            color: #666;
            margin-top: 10px;
            text-align: center;
        }
        .hidden { display: none; }
        .toast {
            position: fixed;
            bottom: 20px;
            right: 20px;
            background: #1a1a2e;
            border-left: 4px solid #ffd700;
            padding: 12px 20px;
            border-radius: 8px;
            display: none;
            z-index: 1000;
            font-size: 14px;
        }
        .modal {
            display: none;
            position: fixed;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            background: rgba(0,0,0,0.95);
            justify-content: center;
            align-items: center;
            z-index: 1000;
        }
        .modal-content {
            background: #1a1a2e;
            border-radius: 20px;
            padding: 30px;
            max-width: 380px;
            width: 90%;
            border: 1px solid #ffd700;
        }
        .modal-content h3 {
            margin-bottom: 15px;
            color: #ffd700;
        }
        hr {
            border-color: rgba(255,215,0,0.2);
            margin: 15px 0;
        }
        @media (max-width: 700px) {
            .container { padding: 15px; }
            h1 { font-size: 1.5rem; }
            .auction-grid { grid-template-columns: 1fr; }
        }
    </style>
</head>
<body>
    <div class="stars" id="stars"></div>
    <div class="balance hidden" id="balanceDisplay">💰 0</div>
    <div class="container">
        <h1>⭐ COSMIC AUCTION HOUSE</h1>
        <div class="sub">where stars bid on mysteries from across the galaxy</div>
        
        <!-- AUTH SECTION -->
        <div id="authSection" class="glass-card">
            <h3>✨ enter the cosmos</h3>
            <input type="text" id="username" placeholder="username" autocomplete="off">
            <input type="email" id="email" placeholder="email" autocomplete="off">
            <input type="password" id="password" placeholder="password">
            <label style="display: flex; align-items: center; gap: 8px; margin: 10px 0;">
                <input type="checkbox" id="anonymousMode" style="width: auto; margin: 0;"> 
                <span>✨ bid anonymously — your identity becomes a star name</span>
            </label>
            <button onclick="register()">🌙 register</button>
            <button class="btn-outline" onclick="showLogin()">🔭 returning star</button>
            <div class="help-text">✨ new here? create an account to start bidding on cosmic treasures</div>
        </div>
        
        <!-- LOGIN SECTION -->
        <div id="loginSection" class="glass-card hidden">
            <h3>🔭 welcome back</h3>
            <input type="email" id="loginEmail" placeholder="email">
            <input type="password" id="loginPassword" placeholder="password">
            <button onclick="login()">⭐ enter the stars</button>
            <button class="btn-outline" onclick="showRegister()">← new star</button>
            <div class="help-text">✨ login to view your balance and place bids</div>
        </div>
        
        <!-- MAIN APP SECTION -->
        <div id="appSection" class="hidden">
            <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px; margin-bottom: 20px;">
                <h3 id="welcomeMsg" style="color: #ffd700;"></h3>
                <div>
                    <button onclick="showCreate()">+ create auction</button>
                    <button class="btn-outline" onclick="logout()">exit</button>
                </div>
            </div>
            
            <!-- CREATE AUCTION FORM -->
            <div id="createForm" class="glass-card hidden">
                <h3>✨ launch a new auction</h3>
                <input type="text" id="auctionTitle" placeholder="item name">
                <textarea id="auctionDesc" rows="2" placeholder="description (optional)" style="width:100%; padding:10px; background:rgba(0,0,0,0.5); border:1px solid rgba(255,215,0,0.3); color:white; border-radius:8px; margin:8px 0;"></textarea>
                <input type="number" id="auctionPrice" placeholder="starting price (minimum $1)">
                <input type="number" id="auctionDuration" placeholder="duration in hours" value="24">
                <label style="display: flex; align-items: center; gap: 8px; margin: 10px 0;">
                    <input type="checkbox" id="isMystery" style="width: auto;"> 
                    <span>⭐ mystery item — seller identity hidden, item revealed to winner</span>
                </label>
                <button onclick="createAuction()">🚀 launch auction</button>
                <button class="btn-outline" onclick="hideCreate()">cancel</button>
            </div>
            
            <!-- ACTIVE AUCTIONS -->
            <div id="auctionsList">
                <h3>🌌 active cosmic auctions</h3>
                <div id="auctionsGrid" class="auction-grid"></div>
            </div>
        </div>
    </div>
    
    <!-- BID MODAL -->
    <div id="bidModal" class="modal">
        <div class="modal-content">
            <h3>⭐ place your cosmic bid</h3>
            <p id="bidTitle" style="margin: 10px 0;"></p>
            <p>current price: <strong style="color:#ffd700; font-size:24px;">$<span id="bidPrice">0</span></strong></p>
            <input type="number" id="bidAmount" placeholder="your bid amount">
            <button onclick="submitBid()">✨ confirm bid</button>
            <button class="btn-outline" onclick="closeModal()">cancel</button>
            <div class="help-text">✨ highest bidder wins when timer ends. outbid? you get refunded.</div>
        </div>
    </div>
    
    <div id="toast" class="toast"></div>

    <script>
        let userId = localStorage.getItem('userId');
        let currentAuction = null;
        
        // create twinkling stars
        for(let i = 0; i < 150; i++) {
            const star = document.createElement('div');
            star.className = 'star';
            star.style.width = Math.random() * 3 + 1 + 'px';
            star.style.height = star.style.width;
            star.style.left = Math.random() * 100 + '%';
            star.style.top = Math.random() * 100 + '%';
            star.style.animationDelay = Math.random() * 5 + 's';
            star.style.animationDuration = Math.random() * 3 + 2 + 's';
            document.getElementById('stars').appendChild(star);
        }
        
        function showToast(msg) {
            const t = document.getElementById('toast');
            t.innerText = msg;
            t.style.display = 'block';
            setTimeout(() => t.style.display = 'none', 3500);
        }
        
        function showLogin() {
            document.getElementById('authSection').classList.add('hidden');
            document.getElementById('loginSection').classList.remove('hidden');
        }
        
        function showRegister() {
            document.getElementById('loginSection').classList.add('hidden');
            document.getElementById('authSection').classList.remove('hidden');
        }
        
        async function register() {
            const username = document.getElementById('username').value;
            const email = document.getElementById('email').value;
            const password = document.getElementById('password').value;
            const anonymous = document.getElementById('anonymousMode').checked;
            if (!username || !email || !password) { showToast('❌ all fields required'); return; }
            const res = await fetch('/register', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username, email, password, anonymous })
            });
            const data = await res.json();
            if (data.success) { 
                showToast('✨ registered successfully! please login'); 
                showLogin();
                document.getElementById('loginEmail').value = email;
            }
            else showToast('❌ username or email already exists');
        }
        
        async function login() {
            const email = document.getElementById('loginEmail').value;
            const password = document.getElementById('loginPassword').value;
            const res = await fetch('/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email, password })
            });
            const data = await res.json();
            if (data.success) {
                userId = data.userId;
                localStorage.setItem('userId', userId);
                document.getElementById('authSection').classList.add('hidden');
                document.getElementById('loginSection').classList.add('hidden');
                document.getElementById('appSection').classList.remove('hidden');
                document.getElementById('balanceDisplay').classList.remove('hidden');
                document.getElementById('welcomeMsg').innerHTML = '✨ ' + data.starName + ' ✨ | 💰 $' + data.balance.toFixed(2);
                document.getElementById('balanceDisplay').innerHTML = '💰 $' + data.balance.toFixed(2);
                showToast('⭐ welcome back, ' + data.starName);
                loadAuctions();
            } else showToast('❌ invalid email or password');
        }
        
        function logout() { 
            localStorage.removeItem('userId'); 
            showToast('🌙 you have left the cosmos');
            setTimeout(() => location.reload(), 500);
        }
        
        function showCreate() { 
            document.getElementById('createForm').classList.remove('hidden');
            document.getElementById('createForm').scrollIntoView({ behavior: 'smooth' });
        }
        function hideCreate() { document.getElementById('createForm').classList.add('hidden'); }
        
        async function createAuction() {
            const title = document.getElementById('auctionTitle').value;
            const description = document.getElementById('auctionDesc').value;
            const price = parseFloat(document.getElementById('auctionPrice').value);
            const duration = parseFloat(document.getElementById('auctionDuration').value);
            const isMystery = document.getElementById('isMystery').checked;
            if (!title || !price || price < 1) { showToast('❌ title and valid price required'); return; }
            if (duration < 1 || duration > 168) { showToast('❌ duration must be between 1 and 168 hours'); return; }
            const res = await fetch('/auctions', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ title, description, startingPrice: price, duration, userId, isMystery })
            });
            const data = await res.json();
            if (data.success) { 
                showToast('🚀 auction launched successfully!'); 
                hideCreate(); 
                document.getElementById('auctionTitle').value = '';
                document.getElementById('auctionDesc').value = '';
                document.getElementById('auctionPrice').value = '';
                loadAuctions();
            } else showToast('❌ failed to create auction');
        }
        
        async function loadAuctions() {
            const res = await fetch('/auctions');
            const data = await res.json();
            const grid = document.getElementById('auctionsGrid');
            if (!data.auctions || data.auctions.length === 0) {
                grid.innerHTML = '<div style="text-align:center; padding:50px; background:rgba(20,20,40,0.5); border-radius:20px;">✨ no active auctions — be the first to launch one ✨</div>';
                return;
            }
            grid.innerHTML = '';
            data.auctions.forEach(a => {
                const ends = new Date(a.endsAt);
                const now = new Date();
                const hoursLeft = Math.max(0, Math.floor((ends - now) / 3600000));
                const minsLeft = Math.max(0, Math.floor(((ends - now) % 3600000) / 60000));
                const timeString = hoursLeft > 0 ? \`\${hoursLeft}h \${minsLeft}m\` : \`\${minsLeft}m\`;
                grid.innerHTML += \`
                    <div class="auction-card">
                        \${a.isMystery ? '<div class="badge">⭐ MYSTERY STAR</div>' : ''}
                        <h3>\${a.title}</h3>
                        <p style="font-size:13px; color:#aaa; margin:5px 0;">\${a.description || 'No description'}</p>
                        <div class="price">$\${a.currentPrice.toFixed(2)}</div>
                        <div>📡 seller: \${a.sellerName}</div>
                        <div class="timer">⏰ ends in: \${timeString}</div>
                        <div class="bid-count">🌠 \${a.bidCount} bid(s) | highest: \${a.highestBidder}</div>
                        \${userId ? \`<button onclick="openBid(\${a.id}, \${a.currentPrice}, '\${a.title.replace(/'/g, "\\\\'")}')" style="margin-top:12px;">⭐ place cosmic bid</button>\` : '<p style="margin-top:12px; font-size:12px; color:#666;">🔭 login to bid</p>'}
                    </div>
                \`;
            });
        }
        
        function openBid(id, price, title) {
            currentAuction = { id, price };
            document.getElementById('bidTitle').innerHTML = '<strong>' + title + '</strong>';
            document.getElementById('bidPrice').innerText = price.toFixed(2);
            document.getElementById('bidAmount').value = price + 1;
            document.getElementById('bidModal').style.display = 'flex';
        }
        
        function closeModal() { document.getElementById('bidModal').style.display = 'none'; }
        
        async function submitBid() {
            const amount = parseFloat(document.getElementById('bidAmount').value);
            if (!amount || amount <= currentAuction.price) {
                showToast('❌ bid must be higher than current price');
                return;
            }
            const res = await fetch('/bid', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ auctionId: currentAuction.id, amount, userId })
            });
            const data = await res.json();
            if (data.success) {
                showToast('⭐ ' + (data.message || 'bid placed successfully!'));
                closeModal();
                loadAuctions();
                document.getElementById('balanceDisplay').innerHTML = '💰 $' + data.newBalance.toFixed(2);
                const welcomeText = document.getElementById('welcomeMsg').innerHTML;
                document.getElementById('welcomeMsg').innerHTML = welcomeText.replace(/\\$[\\d.]+/, '$' + data.newBalance.toFixed(2));
            } else showToast('❌ ' + data.error);
        }
        
        // auto refresh every 10 seconds
        if (userId) {
            document.getElementById('authSection').classList.add('hidden');
            document.getElementById('appSection').classList.remove('hidden');
            document.getElementById('balanceDisplay').classList.remove('hidden');
            loadAuctions();
            fetch('/user/' + userId).then(r=>r.json()).then(d=>{
                if(d) {
                    document.getElementById('welcomeMsg').innerHTML = '✨ ' + d.starName + ' ✨ | 💰 $' + d.balance.toFixed(2);
                    document.getElementById('balanceDisplay').innerHTML = '💰 $' + d.balance.toFixed(2);
                }
            });
        }
        
        setInterval(() => { if(userId) loadAuctions(); }, 10000);
    </script>
</body>
</html>
  `);
});

app.listen(3000, '0.0.0.0', () => {
  console.log('\n⭐ COSMIC AUCTION HOUSE - READY');
  console.log('📍 http://localhost:3000');
  console.log('📍 Share on WiFi: http://YOUR_IP:3000\n');
});
