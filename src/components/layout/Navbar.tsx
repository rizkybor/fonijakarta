"use client";

import { useState, useEffect, useRef } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { X, Map, Users, Calendar, Info, Home, Newspaper, Images, ArrowRight } from 'lucide-react';
import TopoPattern from '@/components/TopoPattern';
import { DEFAULT_MENU, menuKeyOf, type MenuSettings } from '@/lib/siteMenu';

/** Bendera kontrol orienteering: kotak dibagi diagonal, putih (kiri atas) dan oranye (kanan bawah). */
function ControlFlagIcon({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <rect x="2.5" y="2.5" width="19" height="19" rx="2.5" fill="#ffffff" />
      <path d="M21.5 2.5 V19 a2.5 2.5 0 0 1 -2.5 2.5 H2.5 Z" fill="#faae47" />
      <rect x="2.5" y="2.5" width="19" height="19" rx="2.5" fill="none" stroke="#080859" strokeOpacity="0.25" strokeWidth="1.2" />
    </svg>
  );
}

export default function Navbar({ menu = DEFAULT_MENU }: { menu?: MenuSettings }) {
  const [isScrolled, setIsScrolled] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const pathname = usePathname();
  const navRef = useRef<HTMLElement>(null);

  // Tinggi navbar aktual -> CSS var --nav-h, dipakai elemen sticky (filter /maps, /keanggotaan) agar menempel tepat di bawahnya
  useEffect(() => {
    const el = navRef.current; if (!el) return;
    const set = () => document.documentElement.style.setProperty('--nav-h', `${Math.round(el.getBoundingClientRect().height)}px`);
    set();
    const ro = new ResizeObserver(set); ro.observe(el, { box: 'border-box' });
    return () => ro.disconnect();
  }, []);

  // Pages with dark hero sections where navbar text should be white initially
  const isDarkHeroPage = false; // pathname?.startsWith('/maps');

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 20);
    };

    window.addEventListener('scroll', handleScroll);
    handleScroll(); // Check on initial load
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Close mobile menu when route changes
  useEffect(() => {
    // Avoid synchronous state updates if not needed, or wrap in a timeout if necessary
    // But for Next.js pathname change, it's generally fine, just use a timeout to avoid cascading renders
    const timeoutId = setTimeout(() => {
      setIsMobileMenuOpen(false);
    }, 0);
    return () => clearTimeout(timeoutId);
  }, [pathname]);

  // Lock body scroll when mobile menu is open
  useEffect(() => {
    if (isMobileMenuOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [isMobileMenuOpen]);

  const isTextWhite = isDarkHeroPage && !isScrolled && !isMobileMenuOpen;

  const navLinks = [
    { name: 'Beranda', href: '/', icon: Home },
    { name: 'Profil', href: '/profil', icon: Info },
    { name: 'Berita', href: '/berita', icon: Newspaper },
    { name: 'Event', href: '/events', icon: Calendar },
    { name: 'Galeri', href: '/galeri', icon: Images },
    { name: 'Galeri Peta', href: '/maps', icon: Map },
    { name: 'Keanggotaan', href: '/keanggotaan', icon: Users },
  ];
  const visibleLinks = navLinks.filter((l) => { const k = menuKeyOf(l.href); return !k || menu[k]; });

  return (
    <>
      <nav
        ref={navRef}
        className={`fixed top-0 left-0 right-0 z-50 transition-all duration-500 ease-out ${
          isScrolled || isMobileMenuOpen
            ? 'bg-white/80 backdrop-blur-xl border-b border-slate-200/50 shadow-[0_4px_30px_rgb(0,0,0,0.03)] py-4'
            : 'bg-transparent py-6'
        }`}
      >
        <div className="max-w-7xl mx-auto px-6 md:px-8 flex items-center justify-between">
          
          {/* Logo */}
          <Link href="/" className="flex items-center gap-2 group z-50 relative">
            {/* PNG persegi berpadding: dipangkas ke area logo (±2,3:1) agar tampil besar di semua ukuran layar */}
            <div className="relative h-[42px] w-[98px] overflow-hidden flex items-center transition-transform hover:scale-105 duration-300 md:h-[56px] md:w-[130px] lg:h-[64px] lg:w-[150px]">
              <Image
                src="/logo/logofonidki.png"
                alt="FONI Pengprov DKI Jakarta Logo"
                width={520}
                height={140}
                priority
                className={`w-full h-full object-cover object-center ${
                  isTextWhite
                    ? 'drop-shadow-[0_6px_14px_rgba(0,0,0,0.35)]'
                    : ''
                }`}
              />
            </div>
          </Link>

          {/* Desktop Nav */}
          <div className="hidden lg:flex items-center gap-1">
            {visibleLinks.map((link) => {
              const isActive = pathname === link.href;
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`relative px-5 py-2.5 text-sm font-bold transition-all duration-300 rounded-full group overflow-hidden ${
                    isActive 
                      ? (isTextWhite ? 'text-white' : 'text-foni-navy')
                      : (isTextWhite ? 'text-white/70 hover:text-white' : 'text-slate-500 hover:text-slate-900')
                  }`}
                >
                  {/* Hover background effect */}
                  <span className={`absolute inset-0 w-full h-full rounded-full transition-transform duration-300 origin-center scale-0 group-hover:scale-100 ${
                    isTextWhite ? 'bg-white/10' : 'bg-slate-100'
                  } -z-10`}></span>
                  
                  {/* Active Indicator */}
                  {isActive && (
                    <span className={`absolute bottom-1.5 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full ${
                      isTextWhite ? 'bg-foni-orange' : 'bg-foni-orange'
                    }`}></span>
                  )}
                  
                  {link.name}
                </Link>
              );
            })}
          </div>

          {/* Right Action & Mobile Toggle */}
          <div className="flex items-center gap-4 z-50 relative">
            {menu.contact ? (
            <Link
              href="/contact"
              className={`hidden md:flex items-center gap-2 px-6 py-2.5 rounded-full font-bold text-sm transition-all duration-300 transform hover:-translate-y-0.5 hover:shadow-lg ${
                isTextWhite
                  ? "bg-white text-foni-navy hover:bg-slate-50 shadow-white/20"
                  : "bg-foni-navy text-white hover:bg-slate-800 shadow-foni-navy/20"
              }`}
            >
              Hubungi Kami
            </Link>
            ) : null}

            {/* Tombol menu ponsel: bendera kontrol orienteering */}
            <button
              type="button"
              className={`lg:hidden flex h-11 w-11 items-center justify-center rounded-xl border transition-colors ${
                isMobileMenuOpen
                  ? 'border-foni-navy bg-foni-navy text-white'
                  : 'border-slate-200 bg-white hover:border-slate-300'
              }`}
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              aria-label={isMobileMenuOpen ? 'Tutup menu' : 'Buka menu'}
              aria-expanded={isMobileMenuOpen}
              aria-controls="menu-ponsel"
            >
              {isMobileMenuOpen ? <X className="w-5 h-5" /> : <ControlFlagIcon className="h-6 w-6" />}
            </button>
          </div>
        </div>

        {/* Menu ponsel: lintasan orienteering di atas peta kontur */}
        <div
          id="menu-ponsel"
          className={`lg:hidden absolute top-full left-0 right-0 overflow-hidden bg-foni-navy text-white transition-[max-height,opacity] duration-500 ease-in-out ${
            isMobileMenuOpen ? 'max-h-[calc(100dvh-76px)] opacity-100' : 'max-h-0 opacity-0 pointer-events-none'
          }`}
        >
          <div className="relative flex h-[calc(100dvh-76px)] flex-col overflow-y-auto">
            <TopoPattern className="pointer-events-none absolute inset-0 h-full w-full" width={400} height={760}
              peaks={[{ x: 360, y: 120, r: 210, rings: 11, seed: 2.4 }, { x: 40, y: 640, r: 230, rings: 12, seed: 4.8 }]} opacity={0.08} />

            <nav aria-label="Menu utama" className="relative px-6 pt-6">
              <p className="mb-3 text-[11px] font-semibold uppercase tracking-[0.2em] text-white/45">Menu</p>
              <ol className="relative">
                <span aria-hidden="true" className="absolute left-[13px] top-5 bottom-5 w-px bg-[#e0399b]/60" />
                {visibleLinks.map((link, i) => {
                  const isActive = link.href === '/' ? pathname === '/' : pathname?.startsWith(link.href);
                  return (
                    <li
                      key={link.href}
                      className={`transition-all duration-500 ${isMobileMenuOpen ? 'translate-y-0 opacity-100' : '-translate-y-2 opacity-0'}`}
                      style={{ transitionDelay: isMobileMenuOpen ? `${80 + i * 35}ms` : '0ms' }}
                    >
                      <Link href={link.href} aria-current={isActive ? 'page' : undefined} className="group relative flex items-center gap-4 py-3">
                        {isActive ? (
                          <span className="relative flex h-[27px] w-[27px] shrink-0 items-center justify-center rounded-full border-2 border-[#e0399b] bg-foni-navy">
                            <span className="h-[13px] w-[13px] rounded-full bg-[#e0399b]" />
                          </span>
                        ) : (
                          <span className="relative flex h-[27px] w-[27px] shrink-0 items-center justify-center rounded-full border-2 border-[#e0399b]/80 bg-foni-navy text-[11px] font-bold tabular-nums text-white/80 group-hover:border-[#e0399b]">
                            {i + 1}
                          </span>
                        )}
                        <span className={`text-[19px] font-bold tracking-tight ${isActive ? 'text-white' : 'text-white/75 group-hover:text-white'}`}>{link.name}</span>
                        <ArrowRight className={`ml-auto h-4 w-4 transition-transform ${isActive ? 'text-foni-orange' : 'text-white/25 group-hover:translate-x-0.5 group-hover:text-white/60'}`} />
                      </Link>
                    </li>
                  );
                })}
              </ol>
            </nav>

            <div className="relative mt-auto px-6 pb-8 pt-8">
              {menu.contact ? (
              <Link
                href="/contact"
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-foni-orange px-4 py-3.5 text-[15px] font-bold text-foni-navy transition-colors hover:bg-[#ffbd60]"
              >
                Hubungi Kami <ArrowRight className="h-4 w-4" />
              </Link>
              ) : null}
              <p className="mt-4 text-center text-[12px] text-white/45">FONI Pengprov DKI Jakarta · Satu Peta, Seribu Sinergi</p>
            </div>
          </div>
        </div>
      </nav>

      {/* Backdrop overlay for mobile menu */}
      {isMobileMenuOpen && (
        <div 
          className="fixed inset-0 bg-slate-900/20 backdrop-blur-sm z-40 lg:hidden transition-opacity duration-500 cursor-pointer"
          aria-hidden="true"
          onClick={() => setIsMobileMenuOpen(false)}
        />
      )}
    </>
  );
}
