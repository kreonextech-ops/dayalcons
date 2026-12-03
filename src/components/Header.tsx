"use client";

import Link from 'next/link';
import { useState } from 'react';
import { useScroll, useMotionValueEvent } from 'framer-motion';

export default function Header() {
  const [isVisible, setIsVisible] = useState(true);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const { scrollY } = useScroll();

  useMotionValueEvent(scrollY, "change", (current) => {
    const previous = scrollY.getPrevious() ?? 0;
    if (current > previous && current > 100) {
      setIsVisible(false);
    } else {
      setIsVisible(true);
    }
  });

  const toggleMobileMenu = () => {
    setIsMobileMenuOpen(!isMobileMenuOpen);
  };

  const closeMobileMenu = () => {
    setIsMobileMenuOpen(false);
  };

  return (
    <>
      <header 
        className={`fixed left-0 right-0 z-50 w-full px-6 md:px-12 py-5 flex justify-between items-center transition-all duration-500 ease-in-out
          bg-white/90 backdrop-blur-[20px] border-b border-[#E2E8F0] shadow-[0_8px_32px_rgba(0,0,0,0.05)]
          ${isVisible ? 'top-0 translate-y-0 opacity-100' : 'top-0 -translate-y-full opacity-0'}`}
        id="main-header"
      >
        <Link href="/" className="flex items-center gap-3" onClick={closeMobileMenu}>
          <img src="/images/logo-v2.png" alt="Dayal Constructions & Co. Logo" className="h-10 md:h-12 w-auto object-contain cursor-pointer" />
          <div className="flex flex-col mt-1">
            <span className="font-['Plus_Jakarta_Sans',_sans-serif] text-[17px] md:text-[20px] font-[800] text-[#071A2F] leading-none tracking-tight">
              Dayal Constructions & Co.
            </span>
            <span className="text-[14px] md:text-[16px] text-[#5B6472] leading-tight mt-0.5 text-center" style={{ fontFamily: "'Monotype Corsiva', 'Apple Chancery', cursive" }}>
              Born To Build...
            </span>
          </div>
        </Link>
        <nav className="hidden md:flex gap-8 items-center text-sm font-bold text-[#071A2F] uppercase tracking-widest">
          <Link className="hover:text-accent transition-colors" href="/">Home</Link>
          <Link className="hover:text-accent transition-colors" href="/services">Services</Link>
          <Link className="hover:text-accent transition-colors" href="/process">Our Process</Link>
          <Link className="hover:text-accent transition-colors" href="/projects">Projects</Link>
          <Link className="hover:text-accent transition-colors" href="/about">About</Link>
        </nav>
        <div className="flex items-center gap-3">
          <Link className="hidden md:inline-flex items-center justify-center bg-accent text-white font-semibold rounded-full px-6 py-2.5 transition-all duration-250 hover:bg-[#0052AB] hover:-translate-y-0.5 hover:shadow-[0_4px_20px_rgba(22,181,255,0.35)] text-sm uppercase tracking-wider gap-2 shadow-sm" href="/contact">
            <span>Get Free Estimate</span>
            <span className="text-[16px] leading-none">→</span>
          </Link>
          <a 
            href="/crm/auth/sign-in"
            className="hidden md:inline-flex items-center justify-center border border-[#071A2F]/20 text-[#071A2F] font-medium rounded-full px-5 py-2.5 transition-all duration-250 hover:bg-[#071A2F]/5 hover:-translate-y-0.5 text-sm uppercase tracking-wider gap-2"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M11 16l-4-4m0 0l4-4m-4 4h14m-5 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h7a3 3 0 013 3v1" />
            </svg>
            Login
          </a>
          <button 
            className="md:hidden text-[#071A2F] hover:text-accent transition-colors p-2"
            onClick={toggleMobileMenu}
            aria-label="Toggle Mobile Menu"
          >
            <span className="material-symbols-outlined text-3xl">
              {isMobileMenuOpen ? 'close' : 'menu'}
            </span>
          </button>
        </div>
      </header>

      {/* Mobile Menu Overlay */}
      {isMobileMenuOpen && (
        <div className="fixed inset-0 z-40 bg-white flex flex-col items-center justify-center pt-20 md:hidden">
          <nav className="flex flex-col gap-8 items-center text-xl font-bold text-[#071A2F] uppercase tracking-widest">
            <Link className="hover:text-accent transition-colors" href="/" onClick={closeMobileMenu}>Home</Link>
            <Link className="hover:text-accent transition-colors" href="/services" onClick={closeMobileMenu}>Services</Link>
            <Link className="hover:text-accent transition-colors" href="/process" onClick={closeMobileMenu}>Our Process</Link>
            <Link className="hover:text-accent transition-colors" href="/projects" onClick={closeMobileMenu}>Projects</Link>
            <Link className="hover:text-accent transition-colors" href="/about" onClick={closeMobileMenu}>About</Link>
            <Link className="mt-4 bg-accent text-white font-semibold rounded-full px-8 py-3 transition-all duration-250 hover:bg-[#0052AB] text-center flex items-center justify-center gap-2 shadow-sm" href="/contact" onClick={closeMobileMenu}>
              <span>Get Free Estimate</span>
              <span>→</span>
            </Link>
            <a 
              href="/crm/auth/sign-in"
              className="flex items-center gap-2 border border-[#071A2F]/20 text-[#071A2F] font-medium rounded-full px-8 py-3 transition-all duration-250 hover:bg-[#071A2F]/5"
              onClick={closeMobileMenu}
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M11 16l-4-4m0 0l4-4m-4 4h14m-5 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h7a3 3 0 013 3v1" />
              </svg>
              Login
            </a>
          </nav>
        </div>
      )}
    </>
  );
}
