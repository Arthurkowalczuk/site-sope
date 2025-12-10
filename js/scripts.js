document.addEventListener('DOMContentLoaded', async () => {
    
    // ==================================================================
    // 1. CONFIGURAÇÃO (SUPABASE & VARIÁVEIS)
    // ==================================================================
    const SUPABASE_URL = 'https://tfcoxglmhmxkzdogkopx.supabase.co';
    const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InRmY294Z2xtaG14a3pkb2drb3B4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjUyOTA0OTYsImV4cCI6MjA4MDg2NjQ5Nn0.3NHI8_qBKvUj78BIXitcHP4J4NIjMvQfZdSD3rbokXU';
    
    let supabase = null;
    let globalConfig = {}; 

    if (window.supabase) {
        supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
    }

    gsap.registerPlugin(ScrollTrigger);

    // ==================================================================
    // 2. ORQUESTRADOR DE INICIALIZAÇÃO
    // ==================================================================
    async function startSite() {
        const percentDisplay = document.querySelector('.loading-percent');
        const progressBar = document.querySelector('.progress-bar-fill');
        const preloader = document.querySelector('.preloader');
        
        let loadState = { val: 0 };

        // 1. Animação de Carregamento (Visual)
        const animPromise = new Promise(resolve => {
            const tl = gsap.timeline({ onComplete: resolve });
            tl.to(progressBar, { width: "100%", duration: 1.0, ease: "power2.inOut" })
              .to(loadState, { 
                  val: 100, duration: 1.0, ease: "power2.inOut",
                  onUpdate: () => { if(percentDisplay) percentDisplay.innerText = Math.round(loadState.val) + "%"; }
              }, "<");
        });

        // 2. Busca de Dados (Funcional)
        const params = new URLSearchParams(window.location.search);
        const pageSlug = params.get('page'); 
        
        const dataPromise = (async () => {
            await fetchGlobalConfig(); 
            await fetchMenu();
            
            if (!pageSlug || pageSlug === 'home') {
                showView('home');
                applyHomeConfig(globalConfig);
            } else {
                showView('dynamic');
                await renderDynamicPage(pageSlug);
            }
        })();

        // Espera os dois terminarem
        await Promise.all([animPromise, dataPromise]);

        // 3. Destrava o Site (Abertura)
        gsap.to(preloader, {
            yPercent: -100, duration: 0.8, ease: "power4.inOut",
            onComplete: () => {
                document.body.classList.remove('is-locked');
                initGlobalAnimations(); 
                handleAnnouncementBar(); 
                initScrollSpy(); // Inicia o rastreamento do menu corrigido
                
                // Garante que tudo esteja visível
                setTimeout(() => {
                    ScrollTrigger.refresh();
                    document.querySelectorAll('.bento-card').forEach(card => {
                        card.style.opacity = "1"; card.style.visibility = "visible";
                    });
                }, 500);
            }
        });
    }

    function showView(viewName) {
        const home = document.getElementById('home-view');
        const dynamic = document.getElementById('dynamic-view');
        if (viewName === 'home') {
            home.classList.remove('hidden-view');
            dynamic.classList.add('hidden-view');
        } else {
            home.classList.add('hidden-view');
            dynamic.classList.remove('hidden-view');
        }
    }

    // ==================================================================
    // 3. UI: MENU INTELIGENTE & SCROLL SPY (CORREÇÃO CRÍTICA)
    // ==================================================================
    
    // Abrir/Fechar Menu Mobile
    window.toggleMenu = function() {
        const overlay = document.querySelector('.mobile-menu-overlay');
        const trigger = document.getElementById('mobile-trigger');
        
        if (overlay.classList.contains('active')) {
            overlay.classList.remove('active');
            if(trigger) trigger.classList.remove('menu-open');
        } else {
            overlay.classList.add('active');
            if(trigger) trigger.classList.add('menu-open');
        }
    };

    // Scroll Spy (A Lógica que conserta o erro "Sobre/Contato")
    function initScrollSpy() {
        const sections = document.querySelectorAll('section, header, footer'); // Inclui footer na detecção
        const navLinks = document.querySelectorAll('.nav-link');

        window.addEventListener('scroll', () => {
            let current = '';
            
            // 1. Efeito Glass da Navbar
            const nav = document.getElementById('mainNav');
            if (window.scrollY > 50) nav.classList.add('scrolled');
            else nav.classList.remove('scrolled');

            // 2. Detecção de Fundo de Página (A CORREÇÃO)
            // Se o usuário rolou até o fim (margem de erro de 100px), força "contato"
            const isBottom = (window.innerHeight + Math.round(window.scrollY)) >= document.body.offsetHeight - 100;

            if (isBottom) {
                current = 'contato';
            } else {
                // Se não está no fim, calcula a seção atual pelo topo
                sections.forEach(section => {
                    const sectionTop = section.offsetTop;
                    // Ativa se o scroll passou um pouco do topo da seção (-250px para antecipar)
                    if (scrollY >= (sectionTop - 250)) {
                        current = section.getAttribute('id');
                    }
                });
            }

            // 3. Aplica a classe 'active' no link certo
            navLinks.forEach(link => {
                link.classList.remove('active');
                if (current && link.getAttribute('href').includes(current)) {
                    link.classList.add('active');
                }
            });
        });
    }

    // ==================================================================
    // 4. DADOS DO BANCO (SUPABASE)
    // ==================================================================
    async function fetchGlobalConfig() {
        if (!supabase) return;
        try {
            const { data } = await supabase.from('site_config').select('*').eq('id', 1).single();
            if (data) applyConfigToDOM(data);
        } catch (err) { console.error("Erro config:", err); }
    }

    function applyConfigToDOM(config) {
        globalConfig = config; 
        const root = document.documentElement;

        // Aplica cores do tema
        if (config.neon_color) {
            root.style.setProperty('--neon', config.neon_color);
            root.style.setProperty('--neon-dim', hexToRgba(config.neon_color, 0.1));
            // Força atualização visual em elementos chave
            document.querySelectorAll('.highlight-neon, .text-neon').forEach(el => el.style.color = config.neon_color);
        }

        if (config.seo_title) document.title = config.seo_title;
        
        // Scripts de Head (Analytics etc)
        if (config.scripts_head) {
            const range = document.createRange();
            const fragment = range.createContextualFragment(config.scripts_head);
            document.head.appendChild(fragment);
        }

        // Toggle Seções
        toggleSection('.masthead', config.show_hero);
        toggleSection('#manifesto-section', config.show_manifesto);
        toggleSection('#bento-section', config.show_bento);
        toggleSection('#founder-section', config.show_founder);

        // Footer Info
        updateText('#footer-addr-1', config.footer_address_1);
        updateText('#footer-addr-2', config.footer_address_2);
        
        if (config.whatsapp_link) document.querySelectorAll('a[href*="wa.me"]').forEach(l => l.href = config.whatsapp_link);
    }

    function applyHomeConfig(config) {
        if (config.hero_title) {
            const words = config.hero_title.split(" ");
            const last = words.pop();
            const h1 = document.querySelector('.hero-title');
            if(h1) h1.innerHTML = `${words.join(" ")} <br><span class="highlight-neon" style="color:${config.neon_color}">${last}</span>`;
        }
        updateText('.hero-subtitle', config.hero_subtitle);
        updateText('#stat-num-1', config.hero_stat_num_1);
        updateText('#stat-label-1', config.hero_stat_label_1);
        updateText('#stat-num-2', config.hero_stat_num_2);
        updateText('#stat-label-2', config.hero_stat_label_2);

        if (config.marquee_text) {
            const mq = document.querySelector('.marquee-content');
            if(mq) mq.innerHTML = `<span>${(config.marquee_text + " • ").repeat(4)}</span><span>${(config.marquee_text + " • ").repeat(4)}</span>`;
        }

        // Textos do Bento Grid
        if(config.bento_1_title) updateText('.large-card h3', config.bento_1_title);
        if(config.bento_1_desc) updateText('.large-card p', config.bento_1_desc);
        if(config.bento_2_title) updateText('.card-systems h3', config.bento_2_title);
        if(config.bento_2_desc) updateText('.card-systems p', config.bento_2_desc);
        if(config.bento_3_title) updateText('.card-design h3', config.bento_3_title);
        if(config.bento_3_desc) updateText('.card-design p', config.bento_3_desc);
        if(config.bento_4_title) updateText('.wide-card h3', config.bento_4_title);
        if(config.bento_4_desc) updateText('.wide-card p', config.bento_4_desc);

        // Manifesto
        updateText('#row-s .meaning', config.manifesto_s);
        updateText('#row-o .meaning', config.manifesto_o);
        updateText('#row-p .meaning', config.manifesto_p);
        updateText('#row-e .meaning', config.manifesto_e);

        // Founder
        const img = document.querySelector('.founder-photo');
        if (img && config.founder_img) img.src = config.founder_img;
        updateText('.founder-quote', `"${config.founder_quote}"`);
    }

    async function renderDynamicPage(slug) {
        const container = document.getElementById('dynamic-view');
        const { data: page } = await supabase.from('pages').select('id, title').eq('slug', slug).single();
        if (!page) { container.innerHTML = `<h1 style="text-align:center; margin-top:150px;">Página não encontrada</h1>`; return; }
        document.title = `${page.title} | SOPE`;

        const { data: sections } = await supabase.from('page_sections').select('*').eq('page_id', page.id).order('section_order');
        let html = '';
        if(sections) sections.forEach(sec => { html += generateBlockHTML(sec.section_type, sec.content); });
        container.innerHTML = html || '<p>Vazia</p>';
    }

    function generateBlockHTML(type, c={}) {
        // Gera HTML seguro para páginas extras
        if (type === 'hero') return `<header class="masthead dynamic-hero"><div class="grid-background"></div><div class="container position-relative z-2"><div class="row align-items-center"><div class="col-lg-10"><h1 class="display-1 hero-title">${c.title || ''} <br><span class="highlight-neon">${c.highlight || ''}</span></h1><p class="lead mt-4 hero-subtitle">${c.subtitle || ''}</p></div></div></div></header>`;
        return ''; // Adicione mais tipos conforme necessidade
    }

    // ==================================================================
    // 5. ANIMAÇÕES (GSAP)
    // ==================================================================
    function handleAnnouncementBar() {
        const config = globalConfig;
        if (config.show_announcement) {
            const bar = document.getElementById('announcement-bar');
            const txt = document.getElementById('announcement-text');
            if(bar && txt) {
                txt.innerText = config.announcement_text;
                // Injeta cor no CSS Variable para o CSS usar
                if(config.announcement_color) bar.style.setProperty('--alert-color', config.announcement_color);
                
                bar.style.display = 'flex';
                // Animação de entrada
                setTimeout(() => {
                    gsap.to(bar, { y: '0%', duration: 0.6, ease: "power4.out" });
                    document.body.classList.add('has-announcement');
                    
                    // Empurra o Navbar pra baixo apenas a altura da barra (50px)
                    gsap.to('#mainNav', { top: 50, duration: 0.6, ease: "power4.out" });
                }, 300);
            }
        }
    }

    function initGlobalAnimations() {
        // Hero Anims
        if(document.querySelector('.hero-title')) {
            const tl = gsap.timeline();
            tl.from(".hero-tag", { y: 20, opacity: 0, duration: 0.8 }, 0)
              .from(".hero-title", { y: 50, opacity: 0, duration: 1 }, 0.2)
              .from(".hero-subtitle", { y: 30, opacity: 0, duration: 1 }, 0.4)
              .from(".hero-stats", { y: 30, opacity: 0, duration: 1 }, 0.5);
        }
        
        // Marquee
        if(document.querySelector('.marquee-content')) {
            gsap.to(".marquee-content", { xPercent: -50, repeat: -1, duration: 25, ease: "linear" });
        }
        
        // Bento Grid Reveal
        if(document.querySelector('.bento-card')) {
            gsap.utils.toArray('.bento-card').forEach(card => {
                if(card.offsetParent !== null) { 
                    gsap.from(card, { 
                        scrollTrigger: { trigger: card, start: "top 95%" }, 
                        y: 30, opacity: 0, duration: 0.6, ease: "power2.out",
                        onComplete: () => { gsap.set(card, {clearProps: "all"}); } 
                    });
                }
            });
        }

        // Manifesto Reveal (Scroll scrub)
        if(document.querySelector('.sope-reveal-section')) {
            ScrollTrigger.refresh(); // Garante cálculo correto
            gsap.timeline({ scrollTrigger: { trigger: ".sope-reveal-section", start: "top top", end: "+=300%", scrub: 1, pin: true } })
                .to("#row-s .meaning", { y: 0, color: "var(--neon)", duration: 1 })
                .to("#row-s .sep-line", { opacity: 1, duration: 0.5 }, "<")
                .to("#row-o .meaning", { y: 0, color: "var(--neon)", duration: 1 })
                .to("#row-o .sep-line", { opacity: 1, duration: 0.5 }, "<")
                .to("#row-p .meaning", { y: 0, color: "var(--neon)", duration: 1 })
                .to("#row-p .sep-line", { opacity: 1, duration: 0.5 }, "<")
                .to("#row-e .meaning", { y: 0, color: "var(--neon)", duration: 1 })
                .to("#row-e .sep-line", { opacity: 1, duration: 0.5 }, "<");
        }

        // Founder Parallax
        if(document.querySelector('.founder-photo')) {
            gsap.to(".founder-photo", { scrollTrigger: { trigger: ".founder-section", start: "top bottom", end: "bottom top", scrub: true }, y: -50, ease: "none" });
        }
        
        initCursor();
    }

    function initCursor() {
        const dot = document.querySelector('[data-cursor-dot]');
        const outline = document.querySelector('[data-cursor-outline]');
        // Só ativa em mouse real (não touch)
        if (dot && outline && window.matchMedia("(pointer: fine)").matches) {
            dot.style.display='block'; outline.style.display='block';
            window.addEventListener('mousemove', e => {
                dot.style.left = e.clientX+'px'; dot.style.top = e.clientY+'px';
                outline.animate({ left: e.clientX+'px', top: e.clientY+'px' }, { duration: 500, fill: "forwards" });
            });
            document.body.addEventListener('mouseover', e => {
                if(e.target.closest('a, button, .hover-trigger, .bento-card')) {
                    outline.style.width='50px'; outline.style.height='50px'; outline.style.backgroundColor='var(--neon-dim)';
                } else {
                    outline.style.width='30px'; outline.style.height='30px'; outline.style.backgroundColor='transparent';
                }
            });
        }
    }

    async function fetchMenu() {
        const deskList = document.getElementById('desktop-menu-list');
        const mobList = document.getElementById('mobile-menu-list');
        if(!supabase) return;
        try {
            const { data: pages } = await supabase.from('pages').select('*').eq('in_menu', true).order('menu_order');
            if (pages && pages.length > 0) {
                pages.forEach(p => {
                    if(p.slug === 'home') return;
                    // Adiciona links extras sem apagar os fixos
                    deskList.insertAdjacentHTML('beforeend', `<li class="nav-item"><a class="nav-link hover-trigger" href="?page=${p.slug}" style="color:var(--neon)">${p.title}</a></li>`);
                    mobList.insertAdjacentHTML('beforeend', `<li style="--delay: 0.5s"><a href="?page=${p.slug}" onclick="toggleMenu()" style="color:var(--neon)">${p.title}</a></li>`);
                });
            }
        } catch (e) { console.log("Menu dinâmico vazio."); }
    }

    // Auxiliares
    function hexToRgba(hex, alpha) { let c; if(/^#([A-Fa-f0-9]{3}){1,2}$/.test(hex)){ c=hex.substring(1).split(''); if(c.length==3)c=[c[0],c[0],c[1],c[1],c[2],c[2]]; c='0x'+c.join(''); return 'rgba('+[(c>>16)&255,(c>>8)&255,c&255].join(',')+','+alpha+')'; } return hex; }
    function updateText(sel, txt) { const el = document.querySelector(sel); if(el && txt) el.innerText = txt; }
    function toggleSection(sel, shouldShow) { const el = document.querySelector(sel); if(el) (shouldShow === false) ? el.classList.add('section-hidden') : el.classList.remove('section-hidden'); }
    
    // Fechar Barra de Aviso
    window.closeAnnouncement = function() {
        const bar = document.getElementById('announcement-bar');
        if(!bar) return;
        gsap.to(bar, { y: '-100%', duration: 0.4, ease: "power3.in" });
        gsap.to('#mainNav', { top: 0, duration: 0.4, ease: "power3.in" });
        document.body.classList.remove('has-announcement');
        setTimeout(() => bar.style.display = 'none', 400);
    };

    // Atalho Admin (3 cliques no ponto)
    const logoDot = document.querySelector('.navbar-brand .dot'); let clicks=0, t;
    if(logoDot) logoDot.addEventListener('click', e => { e.preventDefault(); clicks++; if(clicks===3) window.location.href='admin.html'; clearTimeout(t); t=setTimeout(()=>clicks=0, 1000); });
    document.addEventListener('keydown', e => { if(e.ctrlKey && e.shiftKey && e.key.toLowerCase()==='l') window.location.href='admin.html'; });

    // Theme Switcher
    const themeBtn = document.getElementById('theme-toggle');
    if(themeBtn) {
        const saved = localStorage.getItem('theme') || 'dark';
        document.documentElement.setAttribute('data-theme', saved);
        themeBtn.addEventListener('click', () => {
            const current = document.documentElement.getAttribute('data-theme');
            const next = current === 'dark' ? 'light' : 'dark';
            document.documentElement.setAttribute('data-theme', next);
            localStorage.setItem('theme', next);
        });
    }

    startSite();
});