# Two Phones, One Heart

Aoudumber Bade · @aoudumber.dev

Do phones, ek private room. Ek insaan hold kare toh doosre ko hint milega. Dono ka touch overlap hote hi heart join hota hai. Finger chhodte hi dono sides alag hoti hain. Yeh animated heartbeat hai. App pulse, GPS, mic ya camera data collect nahi karta.

## Pehli baar laptop par

1. [Node.js](https://nodejs.org/) ka LTS version install karo. Minimum Node 22.13 hai. ZIP extract karo. VS Code mein woh folder kholo jahan package.json hai.
2. Terminal mein neeche ke commands ek-ek karke run karo. Pehli install ke liye internet chahiye.

```sh
npm ci
npm run dev
```

3. Browser mein http://localhost:3000/ kholo. **Try a solo demo** tap karo aur crystal ko ek second tak hold karo. Echo doosri touch simulate karta hai. Exit icon se wapas aao.
4. Real test ke liye **Create a room** karo. Doosre browser mein naya blank tab kholo, site load karo, **Join with code** se 10 characters enter karo. Duplicate tab mein same seat copy ho sakti hai. Dono windows side by side dikhao. Ek hi mouse se simultaneous hold mushkil hai, isliye do phones best hain.
5. Code edit karne ke baad Ctrl+C se server stop karo, phir npm run dev chalao aur browser reload karo. Memory server restart par purane rooms close ho jaate hain.

## Do phones, same private Wi-Fi

Laptop aur phones ko apne trusted Wi-Fi se connect karo. Laptop terminal mein Windows par ipconfig, macOS par Network settings aur Linux par hostname -I se Wi-Fi ka IPv4 address dekho. Agar address 192.168.1.12 ho toh pehle phone par http://192.168.1.12:3000/ kholo. Apne actual IP se replace karo. Ab Create a room se QR generate karo. Doosre phone se scan karo, code confirm karo aur Enter room dabao. Dono par heart hold karo. Agar scan nahi hota, dono phones par wahi IP kholo aur code manually daalo.

localhost sirf usi device par kaam karega. Guest Wi-Fi clients ko isolate kar sakta hai. Trusted network par hi local test karo aur sirf sample data use karo. LAN HTTP par Share, clipboard ya haptics unavailable ho sakte hain.

## Different cities

- Share karne ke liye HTTPS par long-running Node service chahiye, jahan WebSockets aur same-origin HTTP dono allowed hon. ZIP se ek single instance run karo. Build command npm ci && npm run build hai. Start command npm start hai. PORT host se milta hai, default 3000 hai. HOST default 0.0.0.0 hai.
- Reverse proxy par original Host pass karo, WebSocket upgrade allow karo, /api/room aur /socket.io/ ko cache se bahar rakho. Personal use ke liye hosting access control dono intended accounts tak rakho. Sirf ek static hosting folder se multiplayer nahi chalega.
- Is ZIP mein hosting credentials nahi hain. Hosted owner preview ke liye dono devices par owner access chahiye. Password share mat karo. Access alag accounts tak extend karne ke liye alag, authorized hosting chahiye.
- Private preview HTTP requests aur SQLite-compatible D1 use karta hai. ZIP ka default React + Node app Socket.IO use karta hai aur HTTP fallback bhi hai. Default setup ko database ya paid API key nahi chahiye. Production build ke liye npm run build ke baad npm start chalao. Tests ke liye npm test chalao.

## Saath kya kar sakte ho

- **Invite** se QR, room code aur link milte hain. QR isi device par generate hota hai. Live code, QR aur link sirf apne partner ke saath rakho. Room mein pehli khaali seat code wale ko mil sakti hai.
- **Us** mein names, city, note aur anniversary date save karo. Doosre phone par dono hold karte waqt note dikhega. Counter local calendar ke hisaab se hai. Date room mein shared hai. Recent save jeetega.
- **Hug** partner ko short animation aur supported phones par vibration bhejta hai. **Draw** mein dono same canvas par draw kar sakte hain. Undo aur Clear mine apne strokes ke liye hain. Canvas recent 42 stroke segments rakhta hai. Drawing download ke liye neeche arrow icon use karo.
- **Music** mein Afterglow ya Moonlit Waltz select karo. Har phone par ek baar sound enable karo. Shared playback server time follow karta hai. Device volume, mute aur vibration alag hain. Mobile OS, Bluetooth aur network ki wajah se delay ho sakta hai. Haptics ka toggle supported browsers mein dikhega.
- **Card** mein optional photo choose karo. Image device par process hoti hai. Exported PNG 1080 × 1600 hai. Save use karo ya preview ko press-and-hold karke image save karo. Sharing supported ho toh share icon dikhega. Apni photo aur message ke saath card share karne se pehle consent lo.
- Dono touch release karke phir hold karo to replay the moment. Keyboard se heart focus karke Space ya Enter hold kar sakte ho. System reduced motion setting ka support hai. Language EN, HI ya MR choose kar sakte ho.

## Data aur limits

Host Leave room kare toh dono ki session close hoti hai. Guest ke explicit exit par seat khaali hoti hai aur drawing, shared date aur host ka purana note clear hote hain. Guest ka tab bas band karne par seat reserved rehti hai. Original tab reload karke resume karo ya host fresh room banaye. Tab open rehne par periodic sync hota hai. Ek ghanta inactivity ya 8 ghante total ke baad room expire hota hai. Offline exit mein cleanup expiry tak pending reh sakta hai.

Room token tab ke sessionStorage mein aur language preference localStorage mein rehti hai. Server room ke names, date, note, stroke coordinates, touch timing aur music state dekh sakta hai. End-to-end encryption implement nahi kiya hai. Sensitive information mat daalo. Photo kabhi room API ko nahi bheji jaati. Guest ya host login system ZIP mein included nahi hai. Large public launch se pehle authentication, abuse controls, shared state store aur load testing plan karo. Memory server ek process aur 500 active rooms tak bounded hai. Server restart se data reset hota hai. Background tab ya lost connection par hold timeout lag sakta hai.

## Edit karna ho toh

| File | Use |
| --- | --- |
| src/config.js | Title, en/hi/mr, volume, haptics aur sample defaults. Anniversary YYYY-MM-DD mein do. Real personal details yahan mat rakho, kyunki bundle readable hai. |
| src/strings.js | English, Hindi aur Marathi UI copy |
| src/style.css | Phone sizing, colours, fonts aur motion |
| src/diamond.js, src/scene.js | 3D crystal mesh, shading, particles, drawing |
| src/main.jsx, src/components.jsx | Pages, dialogs, gestures, keepsake |
| src/useRoom.js, src/link.js | WebSocket aur HTTP transport, solo mode, touch lifecycle |
| src/audio.js | Original Web Audio scores aur heartbeat sounds |
| server/index.mjs, server/model.mjs | Node server, membership, timing, validation |
| server/worker.mjs, db, drizzle | Optional owner preview adapter aur SQL schema. Normal npm run dev ke liye skip karo. |
| tests | Room state aur real local WebSocket integration tests |

DM Sans aur Playfair Display ki licenses public/fonts mein hain. Client apne fonts aur landscape locally serve karta hai. npm ci third-party dependencies unke individual licenses ke saath install karta hai.
