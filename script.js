lucide.createIcons();

// --- CURSOR ---
const cursor = document.querySelector('#cursor');
window.addEventListener('mousemove', e => {
    gsap.to(cursor, { 
        x: e.clientX - 10, 
        y: e.clientY - 10, 
        duration: 0.1,
        ease: "power2.out"
    });
});

// --- NAVIGATION ---
function showSection(id) {
    console.log("Navigiere zu:", id); // Zum Testen in der Konsole
    
    const sections = document.querySelectorAll('.section-container');
    sections.forEach(s => {
        s.classList.add('hidden-section');
        s.classList.remove('active-section');
    });

    const target = document.getElementById(id + '-section');
    if (!target) return;

    if (target.innerHTML.trim() === "" && id !== 'home') {
        loadSectionContent(id);
    }

    target.classList.remove('hidden-section');
    target.classList.add('active-section');
    
    gsap.fromTo(target, { opacity: 0, y: 30 }, { opacity: 1, y: 0, duration: 0.6 });
    window.scrollTo({top: 0, behavior: 'smooth'});
}

function loadSectionContent(id) {
    const target = document.getElementById(id + '-section');
    const contents = {
        quality: `
            <div class="pt-40 px-6 container mx-auto pb-20">
                <h2 class="text-7xl font-black uppercase italic mb-12 text-[#FF7A00]">Qualität</h2>
                <div class="grid md:grid-cols-2 gap-10">
                    <div class="glass p-12 rounded-[3rem] border-l-4 border-[#FF7A00]">
                        <h3 class="text-3xl font-black mb-4 text-white uppercase italic">Bio-Fleisch</h3>
                        <p class="text-gray-400 leading-relaxed uppercase tracking-widest text-xs">Jeder Patty wird täglich frisch aus 100% Weiderind vorbereitet.</p>
                    </div>
                </div>
            </div>`,
        about: `<div class="pt-40 px-6 container mx-auto pb-20"><h2 class="text-7xl font-black uppercase italic text-[#FF7A00]">Über Uns</h2></div>`,
        contact: `<div class="pt-40 px-6 container mx-auto pb-20 text-white"><h2 class="text-7xl font-black uppercase italic text-[#FF7A00]">Kontakt</h2></div>`,
        admin: `
            <div class="pt-40 px-6 container mx-auto pb-20">
                <h2 class="text-6xl font-black uppercase italic text-[#FF7A00] mb-10 text-center">Bestellungen</h2>
                <div id="admin-orders-list" class="space-y-4"></div>
            </div>`
    };
    target.innerHTML = contents[id];
}

let cart = [];
function addToCart(name, price) {
    cart.push({name, price});
    document.getElementById('cart-count').innerText = cart.length;
    alert(name + " hinzugefügt!");
}

function toggleCart() {
    alert("Warenkorb-Funktion wird geladen...");
}