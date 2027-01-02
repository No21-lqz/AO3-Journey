// ==UserScript==
// @name         AO3 Journey: English Edition
// @namespace    http://tampermonkey.net/
// @version      1.0.19
// @author       No21-lqz
// @description  Track your complete AO3 journey as both creator and reader. Now with local caching for faster subsequent scans!
// @match        https://archiveofourown.org/*
// @match        https://www.archiveofourown.org/*
// @grant        none
// @liscence     MIT License - feel free to use, modify, and distribute!
// ==/UserScript==

(function() {
    'use strict';

    // ==================== CONFIGURATION ====================
    // Keep screen styles and the solid colors used by html2canvas in sync.
    const THEME = {
        cream: '#fff9e5',
        paper: '#fffefa',
        peach: '#fff2e5',
        butter: '#fff9e3',
        honey: '#ffdc80',
        orange: '#f47a35',
        gold: '#e6a126',
        accent: '#a63910',
        ink: '#482c1d',
        muted: '#765538',
        line: '#ebd6a1'
    };

    // 2026 annual report only. Numbered year summaries keep their own palette.
    const REPORT = {
        red: '#990000',
        gold: '#94600d',
        frame: '#d8b468',
        rule: '#dfc185',
        badgeText: '#ffe7a4',
        badge: 'linear-gradient(100deg, #870a11, #ac151c, #870a11)'
    };

    const SCAN_FORMAT = 2; // Work-linked comments and strict AO3 rating data.
    const CONFIG = {
        REPORT_YEAR: 2026,
        NETWORK_TIMEOUT: 30000,
        EXPORT_TIMEOUT: 45000,
        STORAGE_TIMEOUT: 30000,
        REQUEST_DELAY: 1300, // Delay between requests (ms) to respect AO3's servers
        OVERLAP_COUNT: 8, // Consecutive matching entries before reusing older activity
        DEBUG_MODE: false, // Set to true to see detailed logs in console
    };
    
    // Debug logging helper
    function debugLog(...args) {
        if (CONFIG.DEBUG_MODE) {
            console.log('[AO3 Journey]', ...args);
        }
    }

    // ==================== STATE ====================
    let lastRequest = 0;
    let isScanning = false; 
    let yearlyStats = {};
    let allWorksDebug = []; // Store all works with their parsed dates for debugging
    let hasConfirmedAnnualReport = false; // Track if user has already seen confirmation
    let completedUser = null;
    // The privacy choice is scoped to the current account and browser page.
    let anonymousMode = null;
    let currentSnapshot = null;
    let displayedAt = null;
    let carouselListeners = null;

    // Tags to exclude from "other tags" (these are archive warnings, not tropes)
    const ARCHIVE_WARNINGS = [
        "Creator Chose Not To Use Archive Warnings",
        "Graphic Depictions Of Violence", 
        "Major Character Death",
        "No Archive Warnings Apply",
        "Rape/Non-Con",
        "Underage"
    ];

    // ==================== STYLES ====================
    const styles = `
        #floating-journey-btn {
            position: fixed;
            bottom: 20px;
            right: 20px;
            background: linear-gradient(115deg, #ffe995, #ffad61);
            color: ${THEME.ink};
            border: 2px solid rgba(255,255,255,0.3);
            padding: 14px 24px;
            border-radius: 50px;
            font-weight: bold;
            box-shadow: 0 4px 20px rgba(159, 74, 14, 0.25);
            z-index: 999999;
            cursor: pointer;
            font-size: 15px;
            font-family: 'Segoe UI', system-ui, sans-serif;
            transition: all 0.2s ease;
        }
        #floating-journey-btn:hover {
            transform: translateY(-2px);
            box-shadow: 0 6px 25px rgba(159, 74, 14, 0.32);
        }
        
        #journey-overlay {
            position: fixed;
            top: 0;
            left: 0;
            width: 100vw;
            height: 100vh;
            height: 100dvh;
            background: radial-gradient(ellipse at center, ${THEME.paper} 10%, ${THEME.cream} 74%, #ffefc8 100%);
            z-index: 1000000;
            display: none;
            flex-direction: column;
            align-items: center;
            font-family: 'Segoe UI', system-ui, sans-serif;
            color: ${THEME.ink};
            overflow-y: auto;
            box-sizing: border-box;
            padding: 0;
        }
        
        #journey-wrapper {
            width: 100%;
            max-width: 650px;
            margin: 80px auto 20px auto;
            background: ${THEME.paper};
            border-radius: 20px;
            box-shadow: 0 10px 40px rgba(126, 73, 10, 0.15);
        }
        
        #journey-header {
            position: relative;
            top: 0;
            background: transparent !important;
            backdrop-filter: none;
            padding: 15px 15px 15px 15px;
            z-index: 100;
            border-bottom: none;
            border-radius: 20px 20px 0 0;
        }
        
        /* Mobile: smaller header */
        @media (max-width: 480px) {
            #journey-header {
                padding: 10px 10px 10px 10px;
            }
        }
        
        #journey-header.hidden {
            display: none;
        }
        
        #journey-sync, #journey-sync-step, #journey-notes {
            color: ${THEME.muted};
            font-size: 12px;
            line-height: 1.45;
            overflow-wrap: anywhere;
        }
        #journey-recheck {
            background: none !important;
            border: 0 !important;
            box-shadow: none !important;
            padding: 4px !important;
            color: ${THEME.accent} !important;
            font-size: 12px !important;
            text-decoration: underline !important;
            cursor: pointer;
        }
        #journey-notes:not(:empty) { margin: 4px 0; }
        #journey-recheck[hidden], #journey-anonymous-mode[hidden] { display: none !important; }
        #journey-anonymous-mode {
            background: none !important; border: 0 !important; box-shadow: none !important;
            padding: 4px !important; color: ${THEME.accent} !important;
            font-size: 12px !important; text-decoration: underline !important; cursor: pointer;
        }
        #journey-anonymous-choice {
            max-width: 540px; margin: 20px auto; padding: 16px; text-align: left;
            color: ${THEME.ink};
        }
        #journey-anonymous-choice button {
            box-sizing: border-box; display: block; width: 100%; margin: 10px 0;
            padding: 14px; text-align: left; white-space: normal; line-height: 1.5;
            border: 1px solid ${THEME.accent}; border-radius: 8px;
            background: #fff !important; color: #333 !important; cursor: pointer;
        }
        #journey-anonymous-choice button:focus-visible { outline: 3px solid ${THEME.accent}; }
        #journey-anonymous-choice button strong { display: block; color: ${THEME.accent}; }
        #journey-sync-step:not(:empty)::before {
            content: ' · ';
        }

        #journey-header-buttons {
            display: flex;
            justify-content: flex-end;
            align-items: center;
            gap: 8px;
            margin-bottom: 10px;
        }
        
        #journey-title {
            min-width: 0;
            overflow-wrap: anywhere;
            color: ${THEME.accent};
            margin: 0;
            font-family: 'Times New Roman', Times, serif;
            font-size: 1.4em;
            font-weight: normal;
            letter-spacing: -0.5px;
            text-align: left;
        }
        
        #journey-title-container {
            display: flex;
            align-items: center;
            justify-content: flex-start;
            gap: 12px;
            margin-bottom: 10px;
            padding-left: 10px;
        }
        
        #ao3-header-logo {
            height: 36px;
            width: auto;
        }
        
        @media (max-width: 480px) {
            #journey-header-buttons {
                margin-bottom: 8px;
            }
            #journey-title {
                font-size: 1.1em;
            }
            #journey-title-container {
                gap: 8px;
                margin-bottom: 8px;
                padding-left: 5px;
            }
            #ao3-header-logo {
                height: 28px;
            }
        }
        
        #close-journey,
        #export-journey,
        #refresh-journey {
            background: #ffe9a7 !important;
            background-color: #ffe9a7 !important;
            background-image: none !important;
            color: ${THEME.ink} !important;
            border: none !important;
            border-color: transparent !important;
            padding: 10px 20px !important;
            border-radius: 50px !important;
            font-weight: bold !important;
            font-size: 13px !important;
            cursor: pointer !important;
            transition: all 0.2s ease;
            box-shadow: none !important;
            text-shadow: none !important;
        }
        #close-journey:hover,
        #close-journey:active,
        #close-journey:focus,
        #export-journey:hover,
        #export-journey:active,
        #export-journey:focus,
        #refresh-journey:hover,
        #refresh-journey:active,
        #refresh-journey:focus {
            background: ${THEME.honey} !important;
            background-color: ${THEME.honey} !important;
            color: ${THEME.ink} !important;
        }
        #export-journey,
        #refresh-journey {
            display: none;
            margin-right: 8px !important;
        }
        #export-journey.visible,
        #refresh-journey.visible {
            display: inline-block;
        }
        #export-journey:disabled {
            opacity: 1 !important;
            cursor: wait !important;
        }
        #refresh-journey:disabled {
            opacity: 0.6 !important;
            cursor: wait !important;
        }
        
        @media (max-width: 480px) {
            #close-journey,
            #export-journey,
            #refresh-journey {
                padding: 8px 12px !important;
                font-size: 11px !important;
            }
        }
        
        #annual-report-banner {
            margin: 15px 0;
            padding: 0 20px;
            text-align: center;
        }
        
        .annual-report-tab {
            display: inline-block;
            padding: 12px 28px !important;
            background: ${REPORT.badge} !important;
            color: ${REPORT.badgeText} !important;
            border: none !important;
            border-radius: 25px !important;
            font-weight: 700 !important;
            font-size: 15px !important;
            cursor: pointer;
            animation: tabGlow 2s ease-in-out infinite;
            box-shadow: 0 4px 15px rgba(173, 79, 12, 0.3);
            transition: all 0.2s ease;
        }
        
        .annual-report-tab:hover {
            transform: translateY(-2px);
            box-shadow: 0 6px 20px rgba(173, 79, 12, 0.4);
        }
        
        /* Mobile: smaller annual tab */
        @media (max-width: 480px) {
            .annual-report-tab {
                padding: 6px 12px !important;
                font-size: 11px !important;
                border-radius: 15px !important;
            }
            #annual-report-banner {
                margin: 5px 0;
                padding: 0 10px !important;
            }
        }
        
        #year-tabs {
            display: flex;
            gap: 8px;
            flex-wrap: wrap;
            padding: 0 20px 10px 20px;
        }
        
        .year-tab {
            padding: 10px 18px;
            background: ${THEME.paper};
            color: ${THEME.muted};
            border: 1px solid ${THEME.line};
            border-radius: 25px;
            cursor: pointer;
            font-size: 14px;
            font-weight: 600;
            transition: all 0.2s ease;
        }
        .year-tab:hover {
            background: ${THEME.butter};
            color: ${THEME.ink};
        }
        .year-tab.active {
            background: linear-gradient(125deg, ${THEME.honey}, #ffad61);
            color: ${THEME.ink};
            border-color: #ce651d;
        }
        
        #journey-content {
            padding: 20px;
            padding-bottom: 30px;
            width: 100%;
            box-sizing: border-box;
        }
        
        .year-view {
            display: none;
            animation: fadeIn 0.3s ease;
        }
        .year-view.active {
            display: block;
        }
        
        @keyframes fadeIn {
            from { opacity: 0; transform: translateY(10px); }
            to { opacity: 1; transform: translateY(0); }
        }
        
        /* Numbered years keep the red and teal palette, independent of the annual report. */
        .year-view .section-card {
            --year-accent: #990000;
            --year-ink: #9b1c23;
            --year-line: #f0d8d8;
            --year-tint: #fff0f0;
            background: #fffafa;
            color: #28242a;
            padding: 14px 15px 15px;
            margin-bottom: 12px;
            border: 1px solid var(--year-line);
            border-top: 4px solid var(--year-accent);
            border-radius: 14px;
            box-sizing: border-box;
            font-variant-numeric: tabular-nums;
        }
        .year-view .section-card.reader {
            --year-accent: #2a9d8f;
            --year-ink: #116f66;
            --year-line: #d0e9e4;
            --year-tint: #e5f6f1;
            background: #f8fffd;
        }
        .year-view .section-card:last-child { margin-bottom: 0; }
        .year-view .section-title {
            display: flex;
            justify-content: space-between;
            align-items: center;
            font-family: inherit;
            font-weight: 700;
            font-size: 21px;
            line-height: 1.35;
            color: var(--year-accent);
            margin: 0 0 11px;
            padding: 0;
            border: 0;
            background: none;
            text-transform: none;
        }
        .year-view .year-heading {
            justify-content: flex-end;
            text-align: right;
            display: flex;
            flex-wrap: wrap;
            align-items: baseline;
            min-width: 0;
            overflow-wrap: anywhere;
        }
        .year-view .year-heading small {
            order: -1;
            margin-right: 10px;
            font-size: 14px;
            font-weight: 500;
            color: #615b60;
        }
        .year-view .year-brand {
            display: flex;
            flex: none;
            align-items: center;
            margin-right: 8px;
            font: 16px/1.2 Georgia, serif;
            color: #900;
            white-space: nowrap;
        }
        .year-view .year-brand img { width: 32px; height: 22px; margin: 0 5px 0 0; }

        .year-view .stats-grid {
            display: grid;
            grid-template-columns: minmax(0, 1fr) minmax(0, 1.22fr) minmax(0, 1.2fr) minmax(0, 1fr);
            padding: 10px 0;
            border-radius: 9px;
            background: var(--year-tint);
        }
        .year-view .stat-box { display: flex; flex-direction: column; text-align: center; padding: 1px 2px; overflow-wrap: anywhere; }
        .year-view .stat-box + .stat-box { border-left: 1px solid var(--year-line); }
        .year-view .stat-label { font-size: 13px; line-height: 1.35; color: #4e4748; margin-bottom: 4px; }
        .year-view .stat-value { margin-top: auto; font-size: 24px; font-weight: 700; line-height: 1.24; color: var(--year-ink); }
        .year-view .stat-value.long-number { font-size: 18px; }
        .year-view .subsection-label {
            display: flex;
            align-items: center;
            margin: 6px 0 4px;
            padding-top: 8px;
            border-top: 1px solid var(--year-line);
            color: var(--year-ink);
            font-size: 18px;
            font-weight: 700;
            line-height: 1.5;
        }
        .year-view .stats-grid + .subsection-label { border-top: 0; margin-top: 4px; }
        .year-view .subsection-label img { width: 17px; height: 17px; margin: 0 6px 0 0; }

        /* Keep the counts together. Let even unbroken work names wrap in full. */
        .year-view .list-item {
            display: flex;
            align-items: baseline;
            flex-wrap: wrap;
            font-size: 17px;
            line-height: 1.45;
            padding: 3px 0;
        }
        .year-view .list-item-title {
            flex: 1 1 6em;
            min-width: 0;
            margin-right: 8px;
            white-space: normal;
            overflow-wrap: anywhere;
            font-weight: 500;
            color: #28242a;
        }
        .year-view a.work-link {
            color: #28242a !important;
            background: none;
            text-decoration: none;
            border: 0;
        }
        .year-view a.work-link:hover { color: var(--year-ink) !important; text-decoration: underline; }
        .year-view .list-item-value {
            margin-left: auto;
            font-size: 16px;
            font-weight: 650;
            color: var(--year-ink);
            white-space: nowrap;
        }
        .year-view .list-item-value img { width: 15px; height: 15px; vertical-align: -1px; margin: 0 3px 0 0; }
        .year-view .list-item-value img + img { margin-left: 9px; }
        .year-view .year-tags { display: flex; flex-wrap: wrap; margin: 0 -3px -3px; }
        .year-view .year-tags .list-item {
            max-width: calc(100% - 6px);
            box-sizing: border-box;
            font-size: 14px;
            padding: 4px 6px;
            margin: 3px;
            background: var(--year-tint);
            border-radius: 6px;
        }
        .year-view .year-tags .list-item-title { flex: 0 1 auto; margin-right: 5px; }
        .year-view .year-tags .list-item-value { font-size: 13px; }
        .year-view .empty-state { padding: 6px 0; font-size: 14px; }

        /* The export always has 540px available, even on a narrow phone. */
        @media (max-width: 575px) {
            .year-view:not(.year-export) .section-card { padding: 12px; }
            .year-view:not(.year-export) .section-title { font-size: 18px; }
            .year-view:not(.year-export) .year-heading small {
                order: 1;
                margin-right: 0;
                flex-basis: 100%;
                font-size: 13px;
            }
            .year-view:not(.year-export) .year-brand {
                font-size: 13px;
                margin-right: 6px;
                white-space: normal;
            }
            .year-view:not(.year-export) .year-brand img { width: 24px; height: 17px; }
            .year-view:not(.year-export) .stats-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); row-gap: 9px; }
            .year-view:not(.year-export) .stat-box:nth-child(3) { border: 0; }
            .year-view:not(.year-export) .stat-value { font-size: 21px; }
            .year-view:not(.year-export) .stat-value.long-number { font-size: 16px; }
            .year-view:not(.year-export) .list-item { font-size: 16px; }
            .year-view:not(.year-export) .list-item-value { font-size: 14px; }
        }
        @media (max-width: 419px) {
            .year-view:not(.year-export) .year-brand-full { width: 5em; }
            .year-view:not(.year-export) .section-title { font-size: clamp(15px, 4.5vw, 18px); }
        }

        .empty-state {
            color: ${THEME.muted};
            font-size: 12px;
            font-style: italic;
            padding: 10px 0;
        }
        
        #progress-view {
            text-align: center;
            padding: 20px;
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            min-height: 50vh;
        }
        #progress-title {
            font-size: 1.3em;
            font-weight: 700;
            margin-bottom: 20px;
            color: ${THEME.accent};
        }
        #progress-title .dots {
            display: inline-block;
        }
        #progress-title .dots::after {
            content: '';
            animation: dots 1.5s steps(4, end) infinite;
        }
        @keyframes dots {
            0% { content: ''; }
            25% { content: '.'; }
            50% { content: '..'; }
            75% { content: '...'; }
            100% { content: ''; }
        }
        #progress-status {
            color: ${THEME.muted};
            font-size: 14px;
            margin-bottom: 15px;
        }
        #progress-bar-container {
            background: ${THEME.line};
            border-radius: 10px;
            height: 8px;
            overflow: hidden;
            margin: 0 auto 10px auto;
            width: 80%;
            max-width: 300px;
        }
        #progress-bar {
            background: linear-gradient(90deg, ${THEME.gold}, ${THEME.orange});
            height: 100%;
            width: 0%;
            transition: width 0.3s ease;
            border-radius: 10px;
        }
        #progress-detail {
            color: ${THEME.muted};
            font-size: 12px;
        }
        
        #results-view {
            display: none;
        }
        
        /* ==================== ANNUAL REPORT STYLES ==================== */
        
        @import url('https://fonts.googleapis.com/css2?family=Noto+Serif+SC:wght@400;600;700&display=swap');
        
        @keyframes tabGlow {
            0%, 100% { box-shadow: 0 4px 15px rgba(173, 79, 12, 0.3); }
            50% { box-shadow: 0 4px 25px rgba(239, 148, 25, 0.5); }
        }
        
        /* Keep CJK punctuation at its full advance width. html2canvas measures
           DOM text ranges but draws independent canvas runs, so automatic
           punctuation trimming can overlap adjacent brackets (e.g. 《【). */
        .annual-report-view, .year-view {
            text-spacing-trim: space-all;
        }

        .annual-report-view {
            display: none;
            font-family: 'Georgia', 'Times New Roman', serif !important;
            padding: 0 !important;
            margin: 0 !important;
            width: 100% !important;
        }
        .annual-report-view.active {
            display: block;
            animation: fadeIn 0.5s ease;
        }
        
        /* Desktop wrapper */
        .annual-report-wrapper {
            width: 100%;
            min-height: 100%;
            display: flex;
            justify-content: center;
            align-items: flex-start;
            padding: 0;
            box-sizing: border-box;
            background: ${THEME.paper};
        }
        
        .annual-report-container {
            background: ${THEME.cream};
            padding: 15px 15px 10px 15px;
            position: relative;
            overflow: hidden;
            /* Auto height based on content */
            width: 100%;
            min-height: auto;
            display: block;
            box-sizing: border-box;
        }
        
        /* AO3 Branding in annual report */
        .report-branding {
            position: absolute;
            top: 3px;
            left: 3px;
            display: flex;
            align-items: center;
            gap: 6px;
            z-index: 10;
        }
        
        .report-branding-logo {
            height: 20px;
            width: auto;
        }
        
        .report-branding-text {
            font-family: 'Times New Roman', Times, serif;
            font-size: 16px;
            font-weight: normal;
            color: ${REPORT.red};
            line-height: 20px;
        }
        
        /* Carousel wrapper */
        .report-carousel {
            position: relative;
            overflow: hidden;
            touch-action: pan-x;
        }
        
        .report-carousel-track {
            display: flex;
            transition: transform 0.3s ease-in-out;
            will-change: transform;
        }
        
        .report-page {
            width: 100%;
            min-width: 100%;
            flex-shrink: 0;
            padding: 0 10px;
            box-sizing: border-box;
        }
        
        .report-page .report-section {
            flex: none;
            display: block;
            height: auto;
        }
        
        /* Page indicators */
        .page-indicators {
            display: flex;
            justify-content: center;
            gap: 12px;
            padding: 12px 0 8px 0;
            flex-shrink: 0;
        }
        
        .page-dot {
            width: 10px;
            height: 10px;
            border-radius: 50%;
            background: ${THEME.line};
            cursor: pointer;
            transition: all 0.3s ease;
            border: none;
            padding: 0;
        }
        
        .page-dot.active {
            background: ${REPORT.red};
            transform: scale(1.2);
        }
        
        .page-dot:hover {
            background: ${REPORT.gold};
        }
        
        /* Swipe hint */
        .swipe-hint {
            text-align: center;
            color: ${THEME.muted};
            font-size: 12px;
            padding: 5px 0;
            opacity: 1;
            transition: opacity 0.5s ease;
            flex-shrink: 0;
        }
        
        /* Keep the scroll extent stable when the hint fades at the bottom. */
        .swipe-hint.hidden {
            opacity: 0;
            pointer-events: none;
        }
        
        /* Page title label */
        .page-label {
            text-align: center;
            font-size: 16px;
            color: ${REPORT.red};
            font-weight: 700;
            margin-top: 5px;
            margin-bottom: 12px;
            text-transform: uppercase;
            letter-spacing: 3px;
            flex-shrink: 0;
        }
        
        @media (max-width: 480px) {
            .page-label {
                margin-top: 0;
                margin-bottom: 6px;
            }
        }
        
        @media (min-width: 768px) {
            .page-label {
                font-size: 18px;
                margin-top: 8px;
                margin-bottom: 15px;
            }
        }
        
        /* Keep the texture on screen. html2canvas skips only this layer. */
        .report-particles {
            position: absolute;
            top: 0;
            left: 0;
            right: 0;
            bottom: 0;
            background-image: 
                radial-gradient(2px 2px at 20px 30px, rgba(173, 79, 12, 0.08), transparent),
                radial-gradient(2px 2px at 40px 70px, rgba(239, 148, 25, 0.06), transparent),
                radial-gradient(2px 2px at 50px 160px, rgba(173, 79, 12, 0.06), transparent),
                radial-gradient(2px 2px at 90px 40px, rgba(173, 79, 12, 0.08), transparent),
                radial-gradient(2px 2px at 130px 80px, rgba(239, 148, 25, 0.06), transparent),
                radial-gradient(2px 2px at 160px 120px, rgba(173, 79, 12, 0.06), transparent);
            background-size: 200px 200px;
            pointer-events: none;
        }
        
        .report-header {
            text-align: center;
            margin-bottom: 20px;
            position: relative;
            z-index: 1;
        }
        
        .report-year {
            font-size: 60px;
            font-weight: 700;
            color: ${REPORT.red};
            line-height: 1;
            margin-bottom: 8px;
        }
        
        .report-subtitle {
            display: flex;
            justify-content: center;
            align-items: center;
            font-size: 16px;
            color: ${REPORT.gold};
            letter-spacing: 4px;
            margin-bottom: 25px;
        }
        
        .report-rule {
            flex: 0 1 50px;
            height: 1px;
            background: ${REPORT.rule};
        }

        .report-diamond {
            flex: 0 0 5px;
            margin: 0 9px;
            height: 5px;
            background: #c59a44;
            transform: rotate(45deg);
        }

        .report-section {
            background: ${THEME.paper};
            backdrop-filter: blur(10px);
            border-radius: 16px;
            padding: 18px;
            margin-bottom: 15px;
            border: 1px solid ${REPORT.frame};
            box-shadow: 4px 4px 12px rgba(126, 73, 10, 0.15);
            position: relative;
            z-index: 1;
        }
        
        .report-corner {
            position: absolute;
            width: 16px;
            height: 16px;
            pointer-events: none;
            border: 0 solid ${REPORT.frame};
        }
        .report-corner.tl { top: 3px; left: 3px; border-width: 1px 0 0 1px; border-top-left-radius: 6px; }
        .report-corner.tr { top: 3px; right: 3px; border-width: 1px 1px 0 0; border-top-right-radius: 6px; }
        .report-corner.bl { bottom: 3px; left: 3px; border-width: 0 0 1px 1px; border-bottom-left-radius: 6px; }
        .report-corner.br { bottom: 3px; right: 3px; border-width: 0 1px 1px 0; border-bottom-right-radius: 6px; }

        .report-text {
            overflow-wrap: break-word;
            overflow-wrap: anywhere;
            font-size: 17px;
            line-height: 1.8;
            color: ${THEME.ink};
            text-align: left;
            margin-bottom: 12px;
        }
        
        /* Reserve one gutter for the icon on both the screen and the PNG. */
        .report-text:not(.report-closing) {
            position: relative;
            padding-left: 1.65em;
            text-indent: 0;
        }
        .report-text:not(.report-closing) > .report-emoji:first-child {
            position: absolute;
            top: 0;
            left: 0;
            margin: 0;
            white-space: nowrap;
        }
        .report-closing {
            display: flex;
            justify-content: center;
            align-items: flex-start;
        }
        .report-closing > .report-emoji {
            flex: none;
        }

        .report-text:last-child {
            margin-bottom: 0;
        }
        
        .nowrap {
            white-space: nowrap;
            display: inline;
        }
        
        .report-highlight {
            color: ${REPORT.gold};
            font-weight: 700;
            font-size: 1.35em;
        }
        
        .report-highlight.coral {
            color: ${REPORT.red};
        }
        
        .report-highlight.amber {
            color: ${REPORT.gold};
        }
        
        .report-highlight.chestnut {
            color: ${REPORT.gold};
        }
        
        .report-number {
            font-size: 1.5em;
            font-weight: 700;
            color: ${REPORT.red};
        }
        
        .report-emoji {
            font-size: 1.1em;
            margin: 0 2px;
        }
        
        .report-divider {
            height: 1px;
            background: linear-gradient(90deg, transparent, ${REPORT.rule}, transparent);
            margin: 14px 0;
        }
        
        /* Stretch both frames to the taller page. Only body rows share the
           spare space, so the closing line stays at the bottom even after reflow.
           Single reports and PNG clones keep their independent sizing. */
        #journey-wrapper:not(.export-mode) .report-carousel[data-pages="2"] .report-page,
        #journey-wrapper:not(.export-mode) .report-carousel[data-pages="2"] .report-section {
            display: flex;
            flex-direction: column;
        }
        #journey-wrapper:not(.export-mode) .report-carousel[data-pages="2"] .report-section,
        #journey-wrapper:not(.export-mode) .report-carousel[data-pages="2"] .report-text:not(.report-closing) {
            flex: 1 0 auto;
        }
        /* Adjacent margins no longer collapse inside a flex column. */
        #journey-wrapper:not(.export-mode) .report-carousel[data-pages="2"] .report-text + .report-divider {
            margin-top: 0 !important;
        }

        /* The track is as tall as its longest page. Keep one footer below it. */
        .report-footer {
            text-align: center;
            margin: 0 10px;
            padding: 15px 20px 20px 20px;
            position: relative;
            z-index: 1;
        }
        
        
        .report-quote {
            font-size: 17px;
            color: ${THEME.ink};
            font-style: italic;
            margin-bottom: 12px;
            padding: 0 10px;
        }
        
        .report-blessing {
            font-size: 22px;
            font-weight: 700;
            color: ${REPORT.red};
        }
        
        .report-decoration {
            font-size: 16px;
            color: #b48327;
            margin-bottom: 6px;
            letter-spacing: 8px;
        }
        
        .report-decoration-end {
            font-size: 20px;
            margin-top: 8px;
            opacity: 0.8;
        }
        
        .years-badge {
            display: inline-block;
            position: relative;
            background: ${REPORT.badge};
            color: ${REPORT.badgeText};
            padding: 10px 22px;
            border-radius: 50px;
            font-size: 17px;
            margin-bottom: 20px;
            box-shadow: 0 3px 10px rgba(108, 32, 10, 0.16);
            text-align: center;
        }
        
        .report-badge-ring {
            position: absolute;
            top: 3px; right: 3px; bottom: 3px; left: 3px;
            border: 1px solid ${REPORT.frame};
            border-radius: inherit;
            pointer-events: none;
        }

        .years-badge .report-number {
            color: ${REPORT.badgeText};
            font-weight: 700;
            font-size: 1.3em;
        }
        
        /* ==================== CONFIRMATION UI (AO3 Exact Style) ==================== */
        
        .report-confirm-view {
            display: none;
            background: transparent;
            padding: 0 !important;
            margin: 0 !important;
            width: 100% !important;
        }
        .report-confirm-view.active {
            display: block;
        }
        
        .confirm-container {
            padding: 40px 5px;
            max-width: 95%;
            width: 100%;
            margin: 0 auto;
            font-family: Georgia, serif;
            font-size: 14px;
            color: #333;
            background: #fff;
            border-radius: 12px;
            box-sizing: border-box;
        }
        
        .confirm-branding {
            display: flex;
            align-items: center;
            justify-content: flex-start;
            gap: 8px;
            margin-bottom: 15px;
            padding-left: 5px;
        }
        
        .confirm-branding-logo {
            height: 30px;
            width: auto;
        }
        
        .confirm-branding-text {
            font-family: 'Times New Roman', Times, serif;
            font-size: 20px;
            font-weight: normal;
            color: #990000;
            line-height: 30px;
        }
        
        .confirm-warning-box {
            background: #ffe34e;
            border: 1px solid #d89e36;
            border-radius: 8px;
            padding: 3px;
            margin-bottom: 15px;
            box-shadow: inset 1px 1px 0 #4e4518, inset 2px 2px 0 #b39f37;
        }
        
        .confirm-warning-text {
            color: #333;
            font-family: 'Lucida Sans Unicode', 'Lucida Grande', sans-serif;
            font-size: 0.875em;
            line-height: 1.286;
            font-weight: normal;
            margin: 0;
            padding: 0;
        }
        
        .confirm-buttons {
            display: flex;
            gap: 8px;
            flex-wrap: wrap;
            margin-bottom: 15px;
        }
        
        .confirm-btn {
            padding: 5px 15px !important;
            font-family: 'Lucida Sans Unicode', 'Lucida Grande', sans-serif !important;
            font-size: 0.875em !important;
            font-weight: normal !important;
            border-radius: 4px !important;
            cursor: pointer !important;
            text-decoration: none !important;
            color: #333 !important;
        }
        
        .confirm-btn.yes {
            background: #eee !important;
            background-color: #eee !important;
            background-image: linear-gradient(to bottom, #fff 0%, #ddd 100%) !important;
            border: 1px solid #bbb !important;
            box-shadow: inset 0 -2px 3px #aaaaaa !important;
        }
        .confirm-btn.yes:hover {
            background: #ddd !important;
            background-image: linear-gradient(to bottom, #eee 0%, #ccc 100%) !important;
        }
        
        .confirm-btn.no {
            background: #ddd !important;
            background-color: #ddd !important;
            background-image: linear-gradient(to bottom, #ddd 0%, #ccc 100%) !important;
            border: 1px solid #bbb !important;
            box-shadow: inset 0 -2px 3px #aaaaaa !important;
        }
        .confirm-btn.no:hover {
            background: #ccc !important;
            background-image: linear-gradient(to bottom, #ccc 0%, #bbb 100%) !important;
        }
        
        /* Mobile: ensure warning text is not bold */
        @media (max-width: 480px) {
            .confirm-warning-text {
                font-weight: normal !important;
            }
        }
        
        .confirm-subtitle {
            color: ${THEME.muted};
            font-size: 11px;
            line-height: 1.5;
        }
        
        /* ==================== EXPORT-SAFE STYLES ==================== */
        /* When .export-mode is added, switch to html2canvas-friendly styles */
        
        .export-mode, 
        .export-mode * {
            /* Remove all problematic effects globally */
            -webkit-backdrop-filter: none !important;
            backdrop-filter: none !important;
            animation: none !important;
            transition: none !important;
        }
        
        /* Remove all pseudo-elements in export mode */
        .export-mode *::before,
        .export-mode *::after {
            display: none !important;
            content: '' !important;
            background: none !important;
        }
        
        /* Solid backgrounds instead of gradients */
        .export-mode #journey-overlay {
            background: ${THEME.cream} !important;
        }
        
        .export-mode #journey-wrapper {
            background: ${THEME.paper} !important;
            box-shadow: none !important;
        }
        
        .export-mode .annual-report-container {
            background: ${THEME.cream} !important;
            margin: 0 !important;
            border-radius: 0 !important;
        }
        
        .export-mode .report-branding {
            position: absolute !important;
            top: 8px !important;
            left: 8px !important;
            display: flex !important;
            gap: 8px !important;
            z-index: 10 !important;
        }
        
        .export-mode .report-branding-logo {
            height: 24px !important;
            width: auto !important;
        }
        
        .export-mode .report-branding-text {
            font-family: 'Times New Roman', Times, serif !important;
            font-size: 20px !important;
            font-weight: normal !important;
            color: ${REPORT.red} !important;
            line-height: 24px !important;
        }
        
        .export-mode .annual-report-wrapper {
            padding: 0 !important;
            margin: 0 !important;
        }
        
        .export-mode .annual-report-view {
            padding: 0 !important;
            margin: 0 !important;
        }
        
        .export-mode .report-section {
            background: ${THEME.paper} !important;
            opacity: 1 !important;
        }
        
        /* Fix gradient text - use solid color */
        .export-mode .report-year,
        .export-mode .report-blessing {
            background: none !important;
            -webkit-background-clip: unset !important;
            background-clip: unset !important;
            -webkit-text-fill-color: ${REPORT.red} !important;
            color: ${REPORT.red} !important;
        }
        
        /* Solid button backgrounds */
        .export-mode .years-badge {
            background: ${REPORT.badge} !important;
        }
        
        .export-mode .year-tab {
            background: ${THEME.paper} !important;
        }
        
        .export-mode .year-tab.active {
            background: ${THEME.honey} !important;
            box-shadow: none !important;
        }
        
        .export-mode #floating-journey-btn,
        .export-mode #close-journey,
        .export-mode #export-journey,
        .export-mode #journey-header-buttons {
            display: none !important;
        }
        
        /* Keep nowrap in export mode */
        .export-mode .nowrap {
            white-space: nowrap !important;
        }
        
        /* Hide inactive views */
        .export-mode .year-view:not(.active),
        .export-mode .annual-report-view:not(.active),
        .export-mode .report-confirm-view {
            display: none !important;
            height: 0 !important;
            overflow: hidden !important;
        }
        
        /* Scale annual cards between phone and desktop widths, including Split View. */
        @media (max-width: 1024px) {
            .report-text {
                font-size: 16px !important;
                line-height: 1.65 !important;
            }
            .report-highlight { font-size: 1.18em !important; }
            .report-number { font-size: 1.25em !important; }
        }
        @media (max-width: 768px), (max-width: 1024px) and (max-height: 480px) {
            .report-text {
                font-size: 15px !important;
                line-height: 1.55 !important;
                margin-bottom: 8px !important;
            }
            .report-text:last-child { margin-bottom: 0 !important; }
            .report-divider { margin: 8px 0 !important; }
            .report-footer { margin-top: 8px !important; padding: 8px !important; }
            .report-highlight { font-size: 1.12em !important; }
            .report-number { font-size: 1.18em !important; }
        }

        @media (max-width: 480px), (max-width: 1024px) and (max-height: 480px) {
            .report-text { font-size: clamp(13px, 3.33vw, 14px) !important; }
        }

        /* Keep narrow split views compact, including phones in landscape. */
        @media (max-width: 600px), (max-width: 1024px) and (max-height: 480px) {
            .report-header {
                padding-top: 15px !important;
                margin-bottom: 8px;
            }
            .report-year {
                margin-bottom: 3px;
                font-size: 36px !important;
            }
            .report-subtitle {
                font-size: 13px !important;
                letter-spacing: 2px !important;
                margin-bottom: 6px !important;
            }
            .years-badge {
                overflow-wrap: anywhere;
                max-width: 100%;
                box-sizing: border-box;
                font-size: 13px !important;
                padding: 5px 10px !important;
                margin-bottom: 0 !important;
            }
            .years-badge .report-number {
                font-size: 1.12em !important;
            }
            .report-section {
                padding: 10px !important;
                margin-bottom: 6px !important;
            }
            .report-text {
                line-height: 1.5 !important;
                margin-bottom: 6px !important;
            }
            .report-highlight {
                font-size: 1.06em !important;
            }
            .report-number {
                font-size: 1.12em !important;
            }
            .report-emoji {
                font-size: 1em !important;
            }
            .report-divider {
                margin: 5px 0 !important;
            }
            .report-footer {
                margin-top: 0 !important;
                padding: 4px 8px !important;
            }
            .report-decoration { margin-bottom: 3px; }
            .report-decoration-end { margin-top: 3px; font-size: 16px; }
            .report-quote {
                margin-bottom: 5px;
                font-size: 14px !important;
            }
            .report-blessing {
                font-size: 16px !important;
            }
            .annual-report-wrapper {
                padding: 0 !important;
                background: ${THEME.paper} !important;
            }
            .annual-report-container {
                -webkit-text-size-adjust: 100%;
                text-size-adjust: 100%;
                line-height: 1.35;
                padding: 6px 0 8px !important;
                min-height: auto !important;
            }
            .report-branding-logo { height: 14px; }
            .report-branding-text { font-size: 11px; line-height: 14px; }
            .report-carousel {
                margin: 0;
            }
            .report-page {
                padding: 0 5px;
            }
            .page-label {
                font-size: 14px !important;
                margin-top: 0 !important;
                margin-bottom: 6px !important;
            }
            .page-indicators {
                padding: 4px 0 !important;
            }
            .page-dot {
                width: 8px !important;
                height: 8px !important;
            }
            .swipe-hint {
                font-size: 10px !important;
                padding: 3px 0 !important;
            }

            /* Year tabs smaller */
            .year-tab {
                padding: 6px 12px !important;
                font-size: 12px !important;
            }
            #year-tabs {
                gap: 5px !important;
                padding: 0 10px 8px 10px !important;
            }
        }

        /* Let the year cards sit directly on the overlay on laptops and desktops. */
        @media (min-width: 601px) and (any-pointer: fine) {
            #journey-wrapper.year-selected {
                background: transparent;
                box-shadow: none;
            }
        }

        /* Keep the numbered tabs and their cards on the same inset. */
        #journey-wrapper.year-selected #journey-header {
            padding-bottom: 0;
        }
        #journey-wrapper.year-selected #year-tabs {
            padding: 0 5px !important;
        }
        #journey-wrapper.year-selected #journey-content {
            padding: 16px 20px 20px;
        }
        @media (max-width: 600px) {
            #journey-wrapper.year-selected #year-tabs {
                padding: 0 !important;
            }
            #journey-wrapper.year-selected #journey-header {
                padding-left: 12px;
                padding-right: 12px;
            }
            #journey-wrapper.year-selected #journey-content {
                padding: 12px;
            }
        }

        /* html2canvas measures this fixed-width copy after reflow. */
        .year-view.year-export {
            display: block !important;
            position: absolute;
            top: 0;
            left: 0;
            box-sizing: border-box;
            padding: 12px 12px 16px;
            margin: 0;
            animation: none;
            background: white;
        }
    `;

    // ==================== UTILITIES ====================

    // Only trust the signed-in menu, never a byline or a work's navigation.
    function getLoggedInUsername(doc = document) {
        const greeting = doc.getElementById('greeting');
        if (!greeting || greeting.querySelector('form#new_user')) return null;
        const links = greeting.querySelectorAll('a[href]');
        for (const link of links) {
            try {
                const url = new URL(link.getAttribute('href'), location.origin);
                const match = url.pathname.match(/^\/users\/([\w-]+)\/?$/);
                if (url.origin === location.origin && match) return match[1];
            } catch (_) { /* Ignore malformed links added by extensions. */ }
        }
        // Legacy plain-text greetings only. Never prefer translated text over a link.
        return links.length ? null : greeting.textContent.trim().match(/^Hi,\s*([\w-]+)!$/i)?.[1] || null;
    }

    function assertAccount(username, doc = document) {
        const account = getLoggedInUsername(doc);
        if (doc !== document && !account && !doc.querySelector('form#new_user')) {
            throw new Error('AO3 did not return a signed-in page. Check your login or verification prompts.');
        }
        if (account !== username) {
            const error = new Error('Cannot confirm your account. Check your login, pause page translation and reload.');
            error.name = 'AccountChanged';
            throw error;
        }
    }

    function sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    // The deadline covers both headers and body. Even a wrapper that ignores
    // AbortSignal cannot keep the scan locked or feed a late response into it.
    async function fetchPage(url, recheck) {
        const controller = new AbortController();
        let timer;
        const timeout = new Promise((_, reject) => {
            timer = setTimeout(() => {
                reject(new TypeError('Request timed out'));
                controller.abort();
            }, CONFIG.NETWORK_TIMEOUT);
        });
        try {
            const response = await Promise.race([fetch(url, {
                credentials: 'include', mode: 'same-origin',
                cache: recheck ? 'no-store' : 'default',
                headers: { 'Accept': 'text/html' },
                signal: controller.signal
            }), timeout]);
            if (!response.ok) {
                const error = new Error('AO3 request failed. Try again later (HTTP ' + response.status + ')');
                error.status = response.status;
                error.retryAfter = response.headers?.get('Retry-After');
                throw error;
            }
            const text = await Promise.race([response.text(), timeout]);
            return { doc: new DOMParser().parseFromString(text, 'text/html'), responseUrl: response.url };
        } finally {
            clearTimeout(timer);
        }
    }

    // Keep the server's cooldown across a close/reopen and across tabs.
    const cooldownKey = 'ao3-journey-retry-at';
    let retryAt = 0;
    function cooldownUntil() {
        try {
            const stored = Number(localStorage.getItem(cooldownKey));
            if (Number.isFinite(stored) && stored <= 8640000000000000) retryAt = Math.max(retryAt, stored);
        } catch (_) { /* Storage may be disabled. */ }
        return retryAt;
    }

    function recordLimit(header, attempt) {
        const now = Date.now();
        const until = /^\d+$/.test(header || '') ? now + Number(header) * 1000 : Date.parse(header || '');
        const fallback = now + 60000 * (2 ** attempt);
        retryAt = Math.max(cooldownUntil(), until > now && until <= 8640000000000000 ? until : fallback);
        try { localStorage.setItem(cooldownKey, String(retryAt)); } catch (_) { /* In-memory fallback. */ }
    }

    async function fetchWithRetry(url, recheck, username, reportWait) {
        reportWait('');
        let backoffUntil = 0;
        for (let attempt = 0; ; attempt++) {
            const start = Date.now();
            let waiting = false;
            for (;;) {
                const limit = cooldownUntil();
                const now = Date.now();
                const wait = Math.max(limit, backoffUntil, lastRequest + CONFIG.REQUEST_DELAY) - now;
                if (wait <= 0) break;
                if (limit > now || backoffUntil > now) {
                    if (limit - start > 300000) throw limitError();
                    waiting = true;
                    const reason = limit > now ? 'AO3 rate limit (429)' : 'Network unavailable';
                    reportWait(reason + ' · ' + Math.ceil(wait / 1000) + 's until retry');
                }
                await sleep(Math.min(wait, 1000));
            }
            if (waiting) reportWait('');
            assertAccount(username);
            lastRequest = Date.now();
            try {
                return await fetchPage(url, recheck || attempt > 0);
            } catch (error) {
                if (error.status === 429) {
                    recordLimit(error.retryAfter, attempt);
                    if (attempt >= 2) throw limitError();
                } else if (error instanceof TypeError || error.name === 'AbortError') {
                    if (attempt >= 1) throw new Error('Network timeout or connection interrupted. Check your connection and retry.');
                    backoffUntil = Date.now() + 3000;
                } else {
                    throw error;
                }
            }
        }
    }

    function limitError() {
        return new Error('AO3 rate limit (429). Retry after ' + new Date(retryAt).toLocaleString());
    }

    /**
     * Get total pages from pagination element
     */
    function getTotalPages(doc) {
        const pagination = doc.querySelector('ol.pagination');
        if (!pagination) return 1;

        const pageLinks = pagination.querySelectorAll('li a, li .current');
        let maxPage = 1;
        
        pageLinks.forEach(link => {
            const num = parseInt(link.textContent, 10);
            if (!isNaN(num) && num > maxPage) {
                maxPage = num;
            }
        });
        
        return maxPage;
    }

    /**
     * Parse a date string and extract the year reliably
     * Handles formats like "31 Dec 2025", "Dec 31, 2025", "2025-12-31"
     */
    function extractYear(dateStr) {
        if (!dateStr) return null;
        
        // Try to find a 4-digit year directly in the string
        const yearMatch = dateStr.match(/\b(20\d{2}|19\d{2})\b/);
        if (yearMatch) {
            return parseInt(yearMatch[1], 10);
        }
        
        return null;
    }

    /**
     * Parse AO3 date format reliably
     * AO3 uses formats like "31 Dec 2025" or "2025-12-31"
     */
    function parseAO3Date(dateStr) {
        if (!dateStr) return null;
        
        // First, try to extract year directly
        const year = extractYear(dateStr);
        if (!year) return null;
        
        // Try to parse month and day
        // Format: "31 Dec 2025" or "Dec 31, 2025"
        const months = {
            'jan': 0, 'feb': 1, 'mar': 2, 'apr': 3, 'may': 4, 'jun': 5,
            'jul': 6, 'aug': 7, 'sep': 8, 'oct': 9, 'nov': 10, 'dec': 11
        };
        
        const monthMatch = dateStr.toLowerCase().match(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\w*/);
        const dayMatch = dateStr.match(/\b(\d{1,2})\b/);
        
        if (monthMatch && dayMatch) {
            const month = months[monthMatch[1].substring(0, 3)];
            const day = parseInt(dayMatch[1], 10);
            return new Date(year, month, day);
        }
        
        // Fallback: just return a date with the year
        return new Date(year, 0, 1);
    }

    /**
     * Initialize yearly stats structure for a year
     */
    function initYear(year) {
        if (!yearlyStats[year]) {
            yearlyStats[year] = {
                creator: {
                    works: 0,
                    published: 0,
                    relationshipWorks: Object.create(null),
                    words: 0,
                    kudos: 0,
                    comments: 0,
                    hits: 0,
                    fandoms: Object.create(null),
                    relationships: Object.create(null),
                    tags: Object.create(null),
                    topWorks: [],
                    commenters: Object.create(null),
                    kudosGivers: Object.create(null)
                },
                reader: {
                    fics: 0,
                    words: 0,
                    matureClicks: 0,
                    fandoms: Object.create(null),
                    relationships: Object.create(null),
                    tags: Object.create(null),
                    workVisits: Object.create(null),
                    authors: Object.create(null)
                }
            };
        }
    }
    
    /**
     * Parse AO3 date string to Date object
     * Handles "01 Apr 2025", "2025-04-01", etc.
     */
    function parseAO3DateToDate(dateStr) {
        if (!dateStr) return null;
        
        const months = {
            'jan': 0, 'feb': 1, 'mar': 2, 'apr': 3, 'may': 4, 'jun': 5,
            'jul': 6, 'aug': 7, 'sep': 8, 'oct': 9, 'nov': 10, 'dec': 11
        };
        
        // Try format: "01 Apr 2025" or "Apr 01, 2025"
        const match1 = dateStr.match(/(\d{1,2})\s+(\w{3})\w*\s+(\d{4})/);
        if (match1) {
            const day = parseInt(match1[1], 10);
            const month = months[match1[2].toLowerCase().substring(0, 3)];
            const year = parseInt(match1[3], 10);
            if (month !== undefined) {
                return new Date(year, month, day);
            }
        }
        
        // Try format: "Apr 01, 2025"
        const match2 = dateStr.match(/(\w{3})\w*\s+(\d{1,2}),?\s+(\d{4})/);
        if (match2) {
            const month = months[match2[1].toLowerCase().substring(0, 3)];
            const day = parseInt(match2[2], 10);
            const year = parseInt(match2[3], 10);
            if (month !== undefined) {
                return new Date(year, month, day);
            }
        }
        
        // Try ISO format: "2025-04-01"
        const match3 = dateStr.match(/(\d{4})-(\d{2})-(\d{2})/);
        if (match3) {
            return new Date(parseInt(match3[1], 10), parseInt(match3[2], 10) - 1, parseInt(match3[3], 10));
        }
        
        // Fallback to extracting just the year
        const year = extractYear(dateStr);
        if (year) {
            return new Date(year, 0, 1); // Jan 1 of that year
        }
        
        return null;
    }
    
    /**
     * Calculate days in each year between two dates
     * Returns an object like { 2025: 275, 2026: 10 }
     */
    // Optimized: O(years) instead of O(days) - no day-by-day iteration
    function calculateDaysPerYear(startDate, endDate) {
        const result = {};
        
        if (!startDate || !endDate || startDate > endDate) {
            // Fallback: if dates are invalid, use the year from startDate
            if (startDate) {
                result[startDate.getFullYear()] = 1;
            }
            return result;
        }
        
        const midnight = d => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
        const startYear = startDate.getFullYear();
        const endYear = endDate.getFullYear();
        
        for (let year = startYear; year <= endYear; year++) {
            const yearStart = new Date(year, 0, 1);
            const yearEnd = new Date(year, 11, 31);
            
            const rangeStart = year === startYear ? startDate : yearStart;
            const rangeEnd = year === endYear ? endDate : yearEnd;
            
            const days = (midnight(rangeEnd) - midnight(rangeStart)) / 86400000 + 1;
            if (days > 0) {
                result[year] = days;
            }
        }
        
        return result;
    }

    /**
     * Add to object counter
     */
    function addToCounter(obj, key, value = 1) {
        if (!key || key.trim() === '') return;
        const cleanKey = key.trim();
        obj[cleanKey] = (obj[cleanKey] || 0) + value;
    }
    
    /**
     * Clean relationship tag - remove "- Relationship" suffix
     */
    function cleanRelationshipTag(tag) {
        if (!tag) return tag;
        return tag.replace(/\s*-\s*Relationship$/i, '').trim();
    }
    
    /**
     * Extract AO3 logo from page and display in Journey header
     */
    function extractAO3Logo() {
        const logoContainer = document.getElementById('ao3-logo-container');
        if (!logoContainer) return;
        
        // Clear any existing content
        logoContainer.innerHTML = '';
        
        // Use AO3's logo URL directly (more reliable than cloning)
        const logoImg = document.createElement('img');
        logoImg.src = 'https://archiveofourown.org/images/ao3_logos/logo_42.png';
        logoImg.alt = 'AO3';
        logoImg.style.height = '36px';
        logoImg.style.width = 'auto';
        logoContainer.appendChild(logoImg);
    }

    /**
     * Update progress display
     */
    function updateProgress(status, detail = '', percent = null) {
        const statusEl = document.getElementById('progress-status');
        const detailEl = document.getElementById('progress-detail');
        const barEl = document.getElementById('progress-bar');
        
        if (statusEl) statusEl.textContent = status;
        if (detailEl) detailEl.textContent = detail;
        if (barEl && percent !== null) barEl.style.width = `${percent}%`;
    }

    // ==================== LOCAL CACHE AND CHECKPOINTS ====================

    // The completed cache stays intact until every new page has been processed.
    // Store each response separately so a long scan never rewrites its entire history.
    // Bound each database operation, not the entire scan. Abort stalled writes
    // and close any connection delivered after a blocked or timed-out open.
    function storageOperation(start) {
        return new Promise((resolve, reject) => {
            let settled = false;
            let tx;
            function finish(callback, value) {
                if (settled) return;
                settled = true;
                clearTimeout(timer);
                callback(value);
            }
            const timer = setTimeout(() => {
                finish(reject, new Error('Storage timed out. Close other AO3 tabs and reload without clearing saved data.'));
                try { tx?.abort(); } catch (_) { /* Already finished. */ }
            }, CONFIG.STORAGE_TIMEOUT);
            try {
                tx = start(value => finish(resolve, value), error => finish(reject, error ||
                    new Error('Saved progress unavailable. Reload and retry.')), () => settled);
            } catch (error) {
                finish(reject, error);
            }
        });
    }

    function openScanDatabase(username) {
        return storageOperation((resolve, reject, settled) => {
            const request = indexedDB.open('ao3-journey-v1-' + username, 1);
            request.onblocked = () => reject(new Error('Storage blocked. Close other AO3 tabs and reload.'));
            request.onupgradeneeded = () => {
                if (settled()) return request.transaction.abort();
                request.result.createObjectStore('state');
                request.result.createObjectStore('pages');
            };
            request.onsuccess = () => {
                const db = request.result;
                if (settled()) return db.close();
                db.onversionchange = () => db.close();
                resolve(db);
            };
            request.onerror = () => reject(request.error);
        });
    }

    function readState(db, key) {
        return storageOperation((resolve, reject) => {
            const tx = db.transaction('state');
            const request = tx.objectStore('state').get(key);
            tx.oncomplete = () => resolve(request.result);
            tx.onabort = () => reject(tx.error);
            return tx;
        });
    }

    // Compare revisions inside the same transaction as the write. A stale tab
    // must never replace a newer checkpoint or clear someone else's scan.
    function commitScan(db, revision, write) {
        return storageOperation((resolve, reject, settled) => {
            const tx = db.transaction(['state', 'pages'], 'readwrite');
            const state = tx.objectStore('state');
            const check = state.get('revision');
            let error;
            check.onsuccess = () => {
                if (settled()) return;
                if ((check.result || 0) !== revision) {
                    error = new Error('Another tab updated this scan. Reopen Journey to continue.');
                    tx.abort();
                    return;
                }
                try {
                    write(state, tx.objectStore('pages'));
                    state.put(revision + 1, 'revision');
                } catch (e) {
                    error = e;
                    tx.abort();
                }
            };
            tx.oncomplete = () => resolve(revision + 1);
            tx.onerror = event => {
                if (event.target.error?.name === 'QuotaExceededError') error = event.target.error;
            };
            tx.onabort = () => reject(error || tx.error);
            return tx;
        });
    }

    // Fetch saved responses in bounded batches. Older checkpoints use the
    // same [section, page or work ID] keys, so they can resume here too.
    async function loadCheckpoints(db) {
        const saved = new Map();
        const batchSize = 64;
        let range;
        while (true) {
            const batch = await storageOperation((resolve, reject) => {
                const tx = db.transaction('pages');
                const pages = tx.objectStore('pages');
                const keys = pages.getAllKeys(range, batchSize);
                const values = pages.getAll(range, batchSize);
                tx.oncomplete = () => resolve({ keys: keys.result, values: values.result });
                tx.onabort = () => reject(tx.error);
                return tx;
            });
            batch.keys.forEach((key, index) => saved.set(JSON.stringify(key), batch.values[index]));
            if (batch.keys.length < batchSize) return saved;
            range = IDBKeyRange.lowerBound(batch.keys[batch.keys.length - 1], true);
        }
    }

    // Both feeds are newest first. Only reuse the tail after accounting for
    // the entire cached prefix and matching consecutive unchanged records.
    function feedMerger(previous) {
        const items = new Map();
        const old = previous?.values();
        let next = old?.next().value;
        let matches = 0;
        let added = 0;
        let reliable = !!previous;

        function add(item) {
            if (items.has(item.id)) return;
            items.set(item.id, item);
            if (previous && !previous.has(item.id)) added++;
            if (!next) return;
            if (String(item.id).startsWith('missing-')) reliable = false;
            const same = item.id === next.id && item.year === next.year && item.workId === next.workId &&
                item.visits === next.visits && item.commenterName === next.commenterName;
            matches = same ? matches + 1 : 0;

            // A revisit moves an existing work up the list. Consume its old
            // position only when all records before it have been accounted for.
            while (next && items.has(next.id)) next = old.next().value;
        }

        function reuseTail() {
            if (!reliable || !next || matches < CONFIG.OVERLAP_COUNT) return false;
            // Position-derived IDs may change whenever entries shift pages.
            for (const id of previous.keys()) {
                if (String(id).startsWith('missing-')) {
                    reliable = false;
                    return false;
                }
            }
            for (const [id, item] of previous) {
                if (!items.has(id)) items.set(id, item);
            }
            return true;
        }

        return {
            items, add, reuseTail,
            get added() { return added; },
            get hasOverlap() { return reliable && !!next && matches >= CONFIG.OVERLAP_COUNT; }
        };
    }

    // Keep author deletions distinct from entries removed from History. Older
    // builds used a reading-only key when no work link was available.
    function isDeletedWork(row) {
        return row.deletedWork || row.id.startsWith('reading-');
    }

    // A cutoff hides only the visits attributed to the removal year. Keep the
    // cumulative observation as a baseline so it cannot move into a later year.
    function readingCutoffs(saved, readings, archive, year) {
        const cutoffs = new Map(saved?.readingCutoffs);
        function excludeMissing(feed, entries, observedYear) {
            if (!entries || !feed) return;
            for (const [id, years] of entries) {
                if (feed.has(id)) continue;
                for (const row of years) {
                    if (row.year !== observedYear || isDeletedWork(row)) continue;
                    const key = row.year + ':' + id;
                    cutoffs.set(key, Math.max(cutoffs.get(key) || 0, row.visits));
                }
            }
        }
        // v1.0.8/9 hid these rows only until the next January. Capture that
        // decision before using the new scan's year, even on a first upgrade.
        if (saved && !saved.readingCutoffs) {
            excludeMissing(saved.readings, saved.readingArchive, saved.year);
        }
        excludeMissing(readings, archive, year);
        // An identical observation back in the feed contradicts an earlier
        // omission. A calendar rollover alone never restores an excluded row.
        if (cutoffs.size) {
            for (const row of readings.values()) {
                const key = row.year + ':' + row.id;
                if (isDeletedWork(row) || cutoffs.get(key) === row.visits) cutoffs.delete(key);
            }
        }
        return cutoffs;
    }

    // AO3 keeps the same removal form when the work link disappears. Only
    // associate a placeholder with an exact reading ID from this account.
    function readingIdentities(saved, pending) {
        const works = new Map();
        function track(row) {
            if (!row.readingId || !/^\d+$/.test(row.id)) return;
            const key = 'reading-' + row.readingId;
            const old = works.get(key);
            if (!old || row.visits >= old.visits) works.set(key, row);
        }
        saved?.readingArchive?.forEach(years => years.forEach(track));
        saved?.readings?.forEach(track);
        pending.forEach(track);
        function resolve(row) {
            const work = works.get(row.id);
            if (!work) return row;
            // The placeholder has no visit count. Use the known observation,
            // retaining a strictly earlier baseline if the work has returned.
            if (row.year < work.year) return { ...work, year: row.year, visits: row.visits, deletedWork: true };
            return { ...work, deletedWork: true };
        }
        return { track, resolve };
    }

    // v1.0.0 keyed its yearly totals by title. Match only an AO3 work URL
    // belonging to this account. Never delete the source, even after migration.
    function importLegacyVisits(username, previous, current, remember) {
        let legacy;
        try {
            legacy = JSON.parse(localStorage.getItem('ao3_journey_cache'));
        } catch {
            return false; // Retry on a later scan if storage becomes available.
        }
        if (legacy?.username !== username || ![2, 4].includes(legacy.version) ||
            !legacy.data || typeof legacy.data !== 'object') return false;
        for (const [key, stats] of Object.entries(legacy.data || {})) {
            if (!/^20\d\d$/.test(key) || Number(key) > new Date().getFullYear()) continue;
            for (const [title, row] of Object.entries(stats?.reader?.workVisits || {})) {
                if (!Number.isSafeInteger(row?.visits) || row.visits < 1) continue;
                const id = typeof row.url === 'string' &&
                    row.url.match(/^(?:https?:\/\/(?:www\.)?archiveofourown\.org)?\/works\/(\d+)(?:[/?#]|$)/i)?.[1];
                if (!id) continue;
                // The old per-work table did not store ratings, words or tags.
                const details = previous?.get(id) || current.get(id);
                remember({
                    words: 0, fandoms: [], relationships: [], tags: [], ...details,
                    id, title, year: Number(key), visits: row.visits, url: location.origin + '/works/' + id
                });
            }
        }
        return true;
    }

    // Keep cumulative observations separate from the ordered AO3 feed. A work
    // seen in only one year normally needs no extra copy in IndexedDB.
    function buildReadingArchive(username, saved, current, priorVisits = new Map(),
                                 identities = readingIdentities(saved, priorVisits)) {
        const archive = new Map(saved?.readingArchive);
        const { track, resolve } = identities;
        current.forEach(track);
        const previous = saved?.readings;
        function remember(item) {
            if (!item || !/^(?:reading-)?\d+$/.test(item.id) || !Number.isInteger(item.year) ||
                !Number.isSafeInteger(item.visits) || item.visits < 1) return;
            const live = current.get(item.id);
            if (live && live.year === item.year && live.visits >= item.visits) return;
            const years = (archive.get(item.id) || []).slice();
            const index = years.findIndex(entry => entry.year === item.year);
            if (index < 0) {
                years.push(item);
                years.sort((a, b) => a.year - b.year);
            } else if (item.visits >= years[index].visits) {
                years[index] = item;
            }
            archive.set(item.id, years);
        }
        // A work can also reappear during a single scan.
        for (const [id, row] of current) {
            if (!id.startsWith('reading-')) continue;
            const known = resolve(row);
            if (known.id === id || !current.has(known.id)) continue;
            if (current === previous) current = new Map(current);
            current.delete(id);
            remember(known);
        }
        // Fold archived placeholders into the same work on its return.
        for (const [id, years] of archive) {
            if (!id.startsWith('reading-') || !years.length || resolve(years[0]).id === id) continue;
            archive.delete(id);
            years.forEach(row => remember(resolve(row)));
        }
        // Earlier IndexedDB formats inferred ratings from titles. A migration
        // may reuse their visit counts, but only a verified rating counts here.
        const strictRatings = saved?.format === SCAN_FORMAT;
        // An archive may exist even if the previous legacy read failed.
        const legacyVisitsImported = saved?.legacyVisitsImported === true ||
            importLegacyVisits(username, strictRatings ? previous : null, current, remember);
        priorVisits.forEach(row => remember(resolve(row)));
        if (previous) {
            for (const item of previous.values()) {
                if (item === current.get(item.id)) continue;
                remember(resolve(strictRatings ? item : { ...item, mature: !!current.get(item.id)?.mature }));
            }
        }
        // A previously missing work may have returned, or a lower counter may
        // have caught up. Keep the larger observation for each year.
        for (const [id, years] of archive) {
            const live = current.get(id);
            if (!live) continue;
            const kept = years.filter(row => row.year !== live.year || row.visits > live.visits);
            if (!kept.length) archive.delete(id);
            else if (kept.length !== years.length) archive.set(id, kept);
        }
        return { readings: current, readingArchive: archive, legacyVisitsImported };
    }

    function addAnnualReadings(snapshot) {
        const { readings, readingArchive, readingCutoffs } = snapshot;
        function countVisit(row, previous) {
            const cutoff = readingCutoffs?.get(row.year + ':' + row.id) || 0;
            const visits = row.visits - Math.max(previous, cutoff);
            if (visits > 0) addReading(visits === row.visits ? row : { ...row, visits });
        }
        function replay(older, live) {
            let total = 0;
            // A counter decrease or a stale response must not create visits.
            const rows = live ? [...older, live].sort((a, b) => a.year - b.year || b.visits - a.visits) : older;
            for (const row of rows) {
                if (row.visits <= total) continue;
                if (live || row.year < snapshot.year || isDeletedWork(row)) countVisit(row, total);
                total = row.visits;
            }
        }
        for (const item of readings.values()) {
            const older = readingArchive?.get(item.id);
            if (older) replay(older, item);
            else countVisit(item, 0);
        }
        // Keep past years when a work disappears from the current History list.
        if (readingArchive) {
            for (const [id, years] of readingArchive) {
                if (!readings.has(id)) replay(years, null);
            }
        }
    }

    // A failed request or a generic preferences page is not proof that History is off.
    function historyIsDisabled(doc, responseUrl, profile) {
        const preferences = profile + '/preferences';
        const redirected = responseUrl && responseUrl.split(/[?#]/)[0].replace(/\/$/, '') === preferences;
        const checkbox = doc.querySelector('#main input[type="checkbox"][name="preference[history_enabled]"], #main input#preference_history_enabled[type="checkbox"]');
        const heading = doc.querySelector('#main h2.heading')?.textContent.trim();
        const notice = doc.querySelector('.flash.notice, #main .notice')?.textContent || '';
        if (doc.querySelector('#main .error, .flash.error')) return false;
        if (checkbox && redirected) return !checkbox.checked;
        return !checkbox?.checked && (redirected || /^Preferences$/i.test(heading)) &&
            /\b(?:reading )?history (?:is )?disabled\b/i.test(notice);
    }

    // Pages before the last checkpoint can move together when new rows arrive.
    // Persist the new boundaries as one revision, so another interruption cannot
    // leave a mix of old prefix pages and newly downloaded suffix pages.
    function shiftCheckpoints(saved, first, last, additions) {
        const size = first.items.length;
        const shifted = [first];
        let carry = saved[0].items.slice(-additions);
        for (let i = 1; i < saved.length - 1; i++) {
            const page = saved[i];
            if (page.items.length !== size || (page.rowCount ?? size) !== size) return null;
            const items = carry.concat(page.items.slice(0, -additions));
            const inboxIds = page.inboxIds && items.map(item => item.id);
            shifted.push({ ...page, total: first.total, inboxTotal: first.inboxTotal, items, inboxIds });
            carry = page.items.slice(-additions);
        }
        shifted.push(last);
        return shifted;
    }

    function currentYear() {
        return new Date().getFullYear();
    }

    // Absence is meaningful only after reaching the end of History. Verify
    // the pages where a current-year work disappeared, bypassing the HTTP
    // cache. The normal overlap shortcut never needs a second request.
    async function verifyMissingReadings(previous, current, pages, read, checkedFirst) {
        if (!previous?.size || !pages.length) return true;
        const year = currentYear();
        const size = pages[0].rowCount || 1;
        const verify = new Set();
        let index = 0;
        for (const [id, row] of previous) {
            if (row.year === year && !current.has(id) && !isDeletedWork(row) && !id.startsWith('missing-')) {
                verify.add(Math.min(pages.length, 1 + Math.floor(index / size)));
            }
            index++;
        }
        if (!verify.size) return true;
        // A missing suffix can also mean that the pagination itself changed.
        if (previous.size > pages.length * size) verify.add(1);
        let count = 0;
        for (const [i, page] of pages.entries()) {
            if (page.total !== pages.length || page.rowCount > size ||
                (i < pages.length - 1 && page.rowCount !== size)) return false;
            count += page.rowCount;
        }
        if (count !== current.size) return false;
        for (const number of verify) {
            if (number === 1 && checkedFirst) continue;
            const check = await read(number, true);
            if (check.disabled || check.total !== pages.length ||
                JSON.stringify(check.items) !== JSON.stringify(pages[number - 1].items)) return false;
        }
        return true;
    }

    async function runScan(db, username, forceFullScan, savedCache, revision) {
        let memoryOnly = false;
        const quotaNotice = 'Storage full. New progress is only in this tab.';
        async function persist(write, final = false) {
            if (memoryOnly && !final) return;
            try {
                revision = await commitScan(db, revision, write);
                memoryOnly = false;
            } catch (error) {
                if (error.name !== 'QuotaExceededError') throw error;
                // The aborted transaction preserves the last successful checkpoint.
                // Try again when the final transaction can release all saved pages.
                memoryOnly = true;
            }
        }
        const previous = await readState(db, 'progress');
        let progress;
        if (!forceFullScan && previous) {
            const resume = confirm(
                'Resume your saved scan from ' + new Date(previous.savedAt).toLocaleString() +
                '?\nLast saved: ' + previous.label + '\nOK to resume, Cancel to start a new scan.'
            );
            if (resume) progress = previous;
        }

        const fullScan = forceFullScan || progress?.fromYear === null;
        const cache = fullScan ? null : savedCache;
        const checkpoints = previous ? await loadCheckpoints(db) : new Map();
        const savedPages = progress ? checkpoints : new Map();
        // Preserve dated observations before realigning or replacing any pages.
        // This state survives another interruption, independently of page order.
        const priorVisits = (previous && await readState(db, 'priorVisits')) || new Map();
        const scanYear = currentYear();
        let changed = false;
        for (const [key, page] of checkpoints) {
            if (page.format !== SCAN_FORMAT || JSON.parse(key)[0] !== 'readings') continue;
            for (const row of page.items) {
                if (row.year >= scanYear || String(row.id).startsWith('missing-')) continue;
                const token = row.year + ':' + row.id;
                if ((priorVisits.get(token)?.visits || 0) >= row.visits) continue;
                priorVisits.set(token, row);
                changed = true;
            }
        }
        if (changed) {
            await persist(state => state.put(priorVisits, 'priorVisits'));
        }
        // Old checkpoints stored work signatures on listing rows only. Recover
        // them so an upgrade can reuse verified detail pages during a long scan.
        for (const [token, page] of savedPages) {
            if (page.format || JSON.parse(token)[0] !== 'works') continue;
            for (const { id, signature } of page.items) {
                const detail = savedPages.get(JSON.stringify(['work', id]));
                if (detail && signature && !detail.signature) detail.signature = signature;
            }
        }
        if (!progress) {
            progress = {
                year: scanYear,
                fromYear: cache?.year ?? null,
                label: 'Starting scan',
                savedAt: Date.now()
            };
            await persist((state, pages) => {
                pages.clear();
                state.put(progress, 'progress');
            });
        }

        // Always use the scope of the original scan, including a resumed manual
        // full check or a scan that crosses New Year's Day.
        const fromYear = progress.fromYear;
        if (fromYear !== null && cache?.year !== fromYear) {
            throw new Error('Missing base cache. Choose a new scan when reopening Journey.');
        }

        async function request(label, percent, url, parse, recheck = false) {
            function reportWait(message) {
                const step = document.getElementById('journey-sync-step');
                const note = memoryOnly ? quotaNotice + ' ' : '';
                if (completedUser && step) step.textContent = label + ' · ' + note + (message || scanNotice);
                const saving = memoryOnly ? '' : 'Progress saves automatically. ';
                updateProgress(label, note + (message || saving + scanNotice), percent);
            }
            const { doc, responseUrl } = await fetchWithRetry(url, recheck, username, reportWait);
            assertAccount(username);
            assertAccount(username, doc);
            if (!doc.querySelector('#main')) {
                throw new Error('Incomplete AO3 page. Check for a login or verification prompt.');
            }
            return parse(doc, responseUrl);
        }

        async function save(key, label, result, resetSection = false) {
            progress.label = label;
            progress.savedAt = Date.now();
            await persist((state, pages) => {
                if (resetSection) {
                    pages.delete(IDBKeyRange.bound([key[0], 1], [key[0], Number.MAX_SAFE_INTEGER]));
                }
                pages.put(result, key);
                state.put(progress, 'progress');
            });
        }

        const profile = location.origin + '/users/' + encodeURIComponent(username);
        const scanNotice = 'Please pause browsing AO3 while scanning to keep the results accurate.';
        const pageCounts = {};
        const issues = { cachedWorks: 0, listedWorks: 0, skippedWorks: 0, cachedComments: 0, skippedComments: 0 };
        let inboxTotal = 0;
        let historyDisabled = false;
        async function scanPages(section, start, end, parse, consume, reuseTail, verifyTail) {
            let total = 1;
            const label = page => 'Scanning ' + section + ' · page ' + page;
            const read = (page, recheck = false) => request(label(page), start + (end - start) * (page - 1) / total,
                profile + '/' + section + '?page=' + page,
                (doc, responseUrl) => {
                    if (section === 'readings' && page === 1 && historyIsDisabled(doc, responseUrl, profile)) {
                        return { disabled: true };
                    }
                    return parseListPage(doc, section, page, parse);
                }, recheck || (section === 'inbox' && (progress.rebuildInbox || savedCache?.inboxComplete === false)) ||
                    (section === 'readings' && progress.rebuildHistory));

            // Probe both ends of a saved run. A new prefix shifts every page boundary.
            // Reuse the interior only when the shifted rows still match at the far end.
            let saved = [];
            for (let page = 1; ; page++) {
                const result = savedPages.get(JSON.stringify([section, page]));
                if (result?.format !== SCAN_FORMAT || result.partial) break;
                saved.push(result);
            }
            const historyPages = section === 'readings' ? [] : null;
            let checkedFirst = false;
            let first = await read(1);
            const priorPages = Math.max(savedCache?.pageCounts?.[section] || 0, saved[0]?.total || 0);
            // A truncated response can still contain a perfectly valid first page.
            // Verify a collapse without the HTTP cache, before replacing any checkpoints.
            if (first.total === 1 && (priorPages > 1 || first.inboxTotal > first.rowCount)) {
                const checked = await read(1, true);
                if (checked.total === 1 &&
                    (checked.inboxTotal > checked.rowCount || first.rowCount !== checked.rowCount ||
                     JSON.stringify(first.items) !== JSON.stringify(checked.items) ||
                     (checked.rowCount > 0 && (!forceFullScan || !confirm('Only one page remains after checking twice. Replace the previous multi-page list?'))))) {
                    throw new Error('Unexpected loss of pagination. Report kept. Check AO3 and use Full check.');
                }
                checkedFirst = checked.total === 1;
                first = checked;
            }
            if (first.disabled) {
                historyDisabled = true;
                pageCounts.readings = savedCache?.pageCounts?.readings || 0;
                return;
            }
            total = first.total;
            let resume = false;
            let last;
            let additions = 0;
            if (saved.length >= 3 && total >= saved.length && total >= saved[0].total) {
                const oldHead = saved[0].items;
                const fresh = first.items;
                const same = (a, b) => a && b && a.id === b.id &&
                    !String(a.id).startsWith('missing-') && JSON.stringify(a) === JSON.stringify(b);
                additions = fresh.findIndex(item => same(item, oldHead[0]));
                if (additions >= 0 && fresh.length === oldHead.length &&
                    fresh.slice(additions).every((item, i) => same(item, oldHead[i]))) {
                    last = await read(saved.length);
                    const previous = saved[saved.length - 2].items;
                    const expected = previous.slice(previous.length - additions).concat(saved[saved.length - 1].items);
                    resume = previous.length >= additions && last.items.length > additions &&
                        last.items.every((item, i) => same(item, expected[i]));
                }
            }

            if (resume && (first.partial || last.partial)) resume = false;
            if (resume && section === 'inbox' && (first.inboxTotal != null || saved[0].inboxTotal != null)) {
                // A changed inbox can contain deletions or filtered-out comments.
                resume = saved[0].inboxTotal != null && first.inboxTotal === saved[0].inboxTotal + additions;
            }
            if (resume && additions) {
                const shifted = first.rowCount === first.items.length && saved[0].rowCount === first.rowCount
                    ? shiftCheckpoints(saved, first, last, additions) : null;
                if (shifted) {
                    await persist((_, pages) => {
                        shifted.forEach((row, i) => pages.put(row, [section, i + 1]));
                    });
                    saved = shifted;
                } else {
                    resume = false;
                }
            }
            // On mismatch discard only this section's stale pages. The previous
            // complete report and individually saved work details remain intact.
            if (!resume) {
                const key = [section, 1];
                await save(key, label(1), first, savedPages.has(JSON.stringify(key)));
            }
            const seenInbox = section === 'inbox' ? new Set() : null;
            function inboxChanged() {
                const error = new Error('Inbox pages changed during scanning. Reopen Journey to retry.');
                error.name = 'InboxChanged';
                throw error;
            }
            let rawCount = 0;
            let tailProbe;
            for (let page = 1; page <= total; page++) {
                let result;
                if (page === 1) {
                    result = first;
                } else if (resume && page < saved.length) {
                    result = saved[page - 1];
                } else if (resume && page === saved.length) {
                    result = last;
                } else {
                    result = page === total && tailProbe ? tailProbe : await read(page);
                    await save([section, page], label(page), result);
                }
                if (historyPages) {
                    // A new visit can move the last work onto the following page.
                    if (result.total !== first.total || result.items.some(row => history.items.has(identities.resolve(row).id))) {
                        const error = new Error('History keeps changing. Pause browsing and reopen Journey.');
                        error.name = 'HistoryChanged';
                        throw error;
                    }
                    historyPages.push(result);
                }
                if (seenInbox) {
                    if (result.partial) {
                        issues.cachedComments += result.partial.cached;
                        issues.skippedComments += result.partial.skipped;
                        reuseTail = null;
                    }
                    if (result.total !== first.total ||
                        (result.inboxTotal != null && first.inboxTotal != null &&
                         result.inboxTotal !== first.inboxTotal)) inboxChanged();
                    const ids = result.inboxIds || result.items.map(item => item.id);
                    const unique = new Set(ids);
                    if (first.inboxTotal != null && unique.size !== ids.length) inboxChanged();
                    for (const id of unique) {
                        if (seenInbox.has(id)) inboxChanged();
                        seenInbox.add(id);
                    }
                }
                if (!resume || page >= saved.length) total = Math.max(total, result.total);
                pageCounts[section] = total;
                for (const item of result.items) consume(item);
                rawCount += result.rowCount ?? result.items.length;

                // Compare the raw inbox count, not the filtered number of comments
                // on our own works. A deletion need not change the number of pages.
                const previousTotal = cache?.pageCounts?.[section];
                if (!reuseTail || page >= total || !previousTotal || total < previousTotal) continue;
                if (section === 'inbox') {
                    if (!inbox.hasOverlap || rawCount !== inbox.items.size) continue;
                    let expected = first.inboxTotal;
                    if (expected == null) {
                        // Some layouts omit the total. Probe the end once instead.
                        if (!tailProbe) tailProbe = await read(total);
                        if (tailProbe.total !== total) inboxChanged();
                        if (tailProbe.partial) continue;
                        expected = (total - 1) * first.rowCount + tailProbe.rowCount;
                    }
                    if (expected !== cache.inboxTotal + inbox.added) continue;
                    inboxTotal = expected;
                }
                if (reuseTail()) {
                    if (verifyTail) await verifyTail(first.items.length, total);
                    return;
                }
            }
            if (historyPages && await verifyMissingReadings(savedCache?.readings, history.items,
                historyPages, read, checkedFirst) === false) {
                // The next attempt must not reuse the suspect page boundaries.
                progress.rebuildHistory = true;
                await persist((state, pages) => {
                    pages.delete(IDBKeyRange.bound(['readings', 1], ['readings', Number.MAX_SAFE_INTEGER]));
                    state.put(progress, 'progress');
                });
                throw new Error('History changed during verification. The previous report is safe. Reopen to retry.');
            }
            if (section === 'inbox') {
                if (first.inboxTotal != null && first.inboxTotal !== rawCount) inboxChanged();
                inboxTotal = rawCount;
            }
        }

        const listings = new Map();
        await scanPages('works', 1, 5, readListings, item => listings.set(item.id, item));
        // Collect fresh visibility information on every scan; an author may
        // anonymize or reveal an existing work without changing its statistics.
        const privateStats = await request('Checking private work statistics', 5,
            profile + '/stats?flat_view=true', readStatsListings, true);
        const collected = new Map();
        let collectionPages = 1;
        for (let page = 1; page <= collectionPages; page++) {
            const result = await request('Checking works in collections' + ' · ' + page, 5,
                profile + '/works/collected?page=' + page, doc => {
                    if (!/^Works in Challenges\/Collections$/i.test(
                        doc.querySelector('#main h2.heading')?.textContent.trim() || '')) {
                        throw new Error('Unexpected collected works page. Previous report kept.');
                    }
                    return parseListPage(doc, 'works', page, readListings);
                }, true);
            if (page === 1) collectionPages = result.total;
            if (result.total !== collectionPages) throw new Error('Collected works changed while scanning.');
            for (const item of result.items) {
                if (collected.has(item.id)) throw new Error('Collected works changed while scanning.');
                collected.set(item.id, item);
            }
        }
        // The private statistics list establishes ownership. Collection blurbs
        // establish anonymity, and IDs prevent double counting across sources.
        for (const [id, item] of collected) {
            const ordinary = listings.get(id);
            if (ordinary) {
                ordinary.anonymous = ordinary.anonymous || item.anonymous;
                ordinary.unrevealed = ordinary.unrevealed || item.unrevealed;
            }
        }
        for (const [id, stat] of privateStats) {
            const ordinary = listings.get(id);
            const collection = collected.get(id);
            const item = ordinary || collection || {
                id, signature: null,
                fallback: { title: stat.title, workUrl: location.origin + '/works/' + id }
            };
            listings.set(id, { ...item,
                anonymous: !!(ordinary?.anonymous || collection?.anonymous || !ordinary),
                unrevealed: !!(ordinary?.unrevealed || collection?.unrevealed),
                privateKudos: stat.kudos
            });
        }
        const works = new Map();
        for (const { id, signature, fallback, anonymous, unrevealed, privateKudos } of listings.values()) {
            if (unrevealed) continue;
            const sameVisibility = work => work && !work.unrevealed && !!work.anonymous === !!anonymous;
            const sameKudos = work => privateKudos == null || work?.kudos === privateKudos;
            const withVisibility = work => ({ ...work, anonymous: !!(anonymous || work?.anonymous) });
            const old = cache?.works.get(id);
            if (signature && old?.signature === signature && sameVisibility(old) && sameKudos(old)) {
                works.set(id, withVisibility(old));
                continue;
            }
            const url = location.origin + '/works/' + id;
            const key = ['work', id];
            const saved = savedPages.get(JSON.stringify(key));
            if (signature && saved?.signature === signature && sameVisibility(saved) && sameKudos(saved)) {
                works.set(id, withVisibility(saved));
                continue;
            }
            const label = 'Scanning work ' + (works.size + 1) + ' of ' + listings.size;
            let work;
            try {
                work = await request(label, 5 + 15 * works.size / listings.size, url,
                    doc => readWork(doc, url), !!savedCache?.works.get(id)?.needsRefresh);
            } catch (error) {
                if (![403, 404, 410].includes(error.status)) throw error;
                assertAccount(username);
            }
            if (!work) {
                // Only the detail page failed. Keep the ID for dated Inbox comments,
                // but never use the last update as the original publication date.
                const prior = saved || savedCache?.works.get(id);
                const cached = prior?.pubYear && prior.workUrl === url ? prior : null;
                if (cached) issues.cachedWorks++;
                else if (fallback?.pubYear) issues.listedWorks++;
                else issues.skippedWorks++;
                if (prior?.unrevealed) continue;
                const partial = withVisibility(cached || fallback);
                if (privateKudos != null) partial.kudos = privateKudos;
                works.set(id, { ...partial, signature: null, needsRefresh: true });
                continue;
            }
            if (work.unrevealed) continue;
            work = withVisibility(work);
            // The private stats count is authoritative even when work-page
            // markup omits the Kudos field.
            if (privateKudos != null) work.kudos = privateKudos;
            work.signature = signature;
            await save(key, label, work);
            works.set(id, work);
        }

        const hasAnonymous = Array.from(works.values()).some(work => work.anonymous);
        if (hasAnonymous && savedCache?.anonymousInboxVersion !== 1 && !progress.anonymousInboxMigration) {
            progress.anonymousInboxMigration = true;
            progress.rebuildInbox = true;
            await persist((state, pages) => {
                pages.delete(IDBKeyRange.bound(['inbox', 1], ['inbox', Number.MAX_SAFE_INTEGER]));
                state.put(progress, 'progress');
            });
            for (const key of savedPages.keys()) {
                if (JSON.parse(key)[0] === 'inbox') savedPages.delete(key);
            }
        }
        const compatible = cache?.format === SCAN_FORMAT;
        // Older snapshots may have counted duplicate inbox rows as complete.
        const completeInbox = compatible && cache.inboxComplete && cache.inboxTotal != null &&
            (cache.inboxVerified || cache.inboxTotal === cache.comments.size);
        async function scanFeed(section, scan) {
            const isInbox = section === 'inbox';
            for (let attempt = 0; ; attempt++) {
                try {
                    await scan();
                    return;
                } catch (error) {
                    if (error.name !== (isInbox ? 'InboxChanged' : 'HistoryChanged')) throw error;
                    // Only invalidate the affected section, even on a second failure.
                    progress[isInbox ? 'rebuildInbox' : 'rebuildHistory'] = true;
                    await persist((state, pages) => {
                        pages.delete(IDBKeyRange.bound([section, 1], [section, Number.MAX_SAFE_INTEGER]));
                        state.put(progress, 'progress');
                    });
                    if (attempt) throw error;
                    for (const key of savedPages.keys()) {
                        if (JSON.parse(key)[0] === section) savedPages.delete(key);
                    }
                }
            }
        }
        let inbox = feedMerger(null);
        if (works.size) {
            await scanFeed('inbox', async () => {
                issues.cachedComments = issues.skippedComments = 0;
                const reuse = completeInbox && !progress.rebuildInbox;
                inbox = feedMerger(reuse ? cache.comments : null);
                await scanPages('inbox', 20, 45, doc => readComments(doc, username, progress.anonymousInboxMigration ? null : savedCache?.comments),
                    inbox.add, reuse ? inbox.reuseTail : null);
            });
        }
        let history, identities;
        await scanFeed('readings', async () => {
            history = feedMerger(compatible && !progress.rebuildHistory ? cache.readings : null);
            identities = readingIdentities(savedCache, priorVisits);
            function consumeReading(row) {
                identities.track(row);
                history.add(identities.resolve(row));
            }
            await scanPages('readings', 45, 98, readHistory, consumeReading, history.reuseTail,
                async (pageSize, total) => {
                    // Stop at the overlap without fetching unchanged middle or last pages.
                    if (pageSize && Math.ceil(history.items.size / pageSize) === total) return;
                    // Don't commit a suspect merge. Resuming must fetch the remaining history
                    // instead of repeatedly stopping at the same eight matching records.
                    progress.rebuildHistory = true;
                    progress.label = 'Reading history changed';
                    progress.savedAt = Date.now();
                    await persist(state => state.put(progress, 'progress'));
                    const error = new Error('Reading history changed. Showing the saved report. Use Full check or resume the scan to verify history.');
                    error.name = 'HistoryMismatch';
                    throw error;
                });
        });

        // Even an explicit full check must retain earlier annual baselines.
        const readings = historyDisabled && savedCache?.format === SCAN_FORMAT
            ? savedCache.readings : history.items;
        const snapshot = {
            format: SCAN_FORMAT,
            anonymousScanVersion: 1,
            anonymousInboxVersion: !savedCache || savedCache.anonymousInboxVersion === 1 ||
                progress.anonymousInboxMigration || !completeInbox ? 1 : 0,
            year: currentYear(),
            savedAt: Date.now(),
            pageCounts,
            works,
            issues,
            inboxComplete: !issues.cachedComments && !issues.skippedComments,
            inboxVerified: !issues.cachedComments && !issues.skippedComments,
            inboxTotal,
            historyDisabled,
            comments: inbox.items,
            ...buildReadingArchive(username, savedCache, readings, priorVisits, identities)
        };
        snapshot.readingCutoffs = readingCutoffs(savedCache, snapshot.readings, snapshot.readingArchive, snapshot.year);
        assertAccount(username);
        await persist((state, pages) => {
            pages.clear();
            state.delete('progress');
            state.delete('priorVisits');
            state.put(snapshot, 'cache');
        }, true);
        if (memoryOnly) snapshot.unsaved = true;
        return snapshot;
    }

    // A login redirect, error page or unrecognized layout must never become an empty snapshot.
    function parseListPage(doc, section, page, parse) {
        const main = doc.querySelector('#main');
        const current = main.querySelector('ol.pagination .current, ol.pagination [aria-current="page"]');
        const total = getTotalPages(doc);
        const rows = main.querySelectorAll({
            works: 'li.work.blurb',
            readings: 'li.reading',
            inbox: 'li.comment, li[id^="feedback_comment_"], #inbox-form li[role="article"]'
        }[section]);
        const heading = main.querySelector('h2.heading')?.textContent.trim() || '';
        const empty = {
            works: !!main.querySelector('ol.work.index:not(.reading)') && !main.querySelector('ol.work.index li'),
            readings: /^(?:My )?History$/i.test(heading) &&
                /List of History Items/i.test(main.querySelector('h3.landmark')?.textContent || '') &&
                !main.querySelector('ol.reading.index'),
            inbox: /My Inbox\s*\(0 comments?\b/i.test(heading)
        }[section];
        const count = section === 'inbox' && heading.match(/My Inbox\s*\(\s*([\d,]+)\s+comments?\b/i);
        const inboxTotal = count ? Number(count[1].replace(/,/g, '')) : null;
        const parsed = parse(doc, page);
        const items = section === 'inbox' ? parsed.items : parsed;
        if (doc.querySelector('#main .error, .flash.error') ||
            total < page || (current && parseInt(current.textContent, 10) !== page) ||
            (!rows.length && !(empty && page === 1 && total === 1)) ||
            (section !== 'inbox' && items.length !== rows.length)) {
            throw new Error('Unexpected ' + section + ' page ' + page + '. Previous report kept. Reopen to retry.');
        }
        // Include even the IDs of replies that are excluded from report totals.
        const inboxIds = section === 'inbox' ? Array.from(rows, inboxRowId).filter(Boolean) : undefined;
        const result = { total, items, rowCount: rows.length, inboxTotal, inboxIds, format: SCAN_FORMAT };
        if (parsed.cached || parsed.skipped) result.partial = { cached: parsed.cached, skipped: parsed.skipped };
        return result;
    }

    // Private Statistics includes the account's posted works even when AO3 hides
    // their authorship on the public works list. Never search other users' works.
    function readStatsListings(doc) {
        const main = doc.querySelector('#main');
        const heading = main.querySelector('h2.heading')?.textContent.trim();
        const index = main.querySelector('ul.statistics.index.group');
        if (/^Statistics$/i.test(heading || '') && !index &&
            /You currently have no works posted to the Archive/i.test(main.textContent)) return new Map();
        if (!/^Statistics$/i.test(heading || '') || !index ||
            !/^All Years$/i.test(main.querySelector('ol.year.actions .current')?.textContent.trim() || '') ||
            main.querySelector('.error')) {
            throw new Error('Unexpected private Statistics page. Previous report kept.');
        }
        const items = new Map();
        for (const row of index.querySelectorAll('li.fandom > ul.index > li')) {
            const link = row.querySelector('dt > a[href*="/works/"]');
            const id = link?.getAttribute('href').match(/\/works\/(\d+)/)?.[1];
            if (!id) throw new Error('Unexpected work in private Statistics.');
            const value = row.querySelector('dl.stats dd.kudos')?.textContent.trim().replace(/,/g, '');
            items.set(id, { id, title: link.textContent.trim(),
                kudos: /^\d+$/.test(value || '') ? Number(value) : null });
        }
        if (!items.size) throw new Error('Unexpected private Statistics layout.');
        return items;
    }

    function readListings(doc) {
        const listings = [];
        for (const item of doc.querySelectorAll('li.work.blurb')) {
            const link = item.querySelector('h4.heading a[href*="/works/"]');
            const id = link?.getAttribute('href').match(/\/works\/(\d+)/)?.[1];
            if (!id) continue;
            const date = item.querySelector('p.datetime')?.textContent.trim();
            const stats = item.querySelector('dl.stats')?.textContent.trim();
            const signature = date && stats ? JSON.stringify([
                date, stats, link.textContent, item.querySelector('.tags')?.textContent,
                item.querySelector('.fandoms')?.textContent
            ]) : null;
            const workUrl = location.origin + '/works/' + id;
            // Use list statistics only when there is an explicit publication date.
            // The ordinary p.datetime can be a much later chapter update.
            const detail = item.querySelector('dd.published') && item.querySelector('dd.words')
                ? readWork(item, workUrl) : null;
            const fallback = { ...detail, workUrl, title: link.textContent.trim() };
            listings.push({ id, signature, fallback,
                anonymous: item.classList.contains('anonymous'),
                unrevealed: item.classList.contains('mystery') });
        }
        return listings;
    }

    function readWork(doc, workUrl) {
        // Read the original publication date from the work page.
        const publishedEl = doc.querySelector('dd.published');
        const pubDateStr = publishedEl?.textContent?.trim() || '';

        // Get status/updated date
        const statusEl = doc.querySelector('dd.status') ||
            (doc.matches?.('li.work.blurb') && doc.querySelector('p.datetime'));
        const statusDateStr = statusEl?.textContent?.trim() || pubDateStr;

        // Extract years
        const pubYear = extractYear(pubDateStr);
        const statusYear = extractYear(statusDateStr) || pubYear;

        const unrevealed = !!doc.querySelector('.work.mystery') ||
            Array.from(doc.querySelectorAll('p.notice')).some(node =>
                /will be revealed soon|has not been revealed/i.test(node.textContent));
        if (unrevealed) return { unrevealed: true };
        if (!pubYear) return null;

        // Get work title
        const titleEl = doc.querySelector('h2.title');
        const title = titleEl?.textContent?.trim() || 'Unknown Work';

        // Get stats from the stats section on the work page
        const wordsEl = doc.querySelector('dd.words');
        const kudosEl = doc.querySelector('dd.kudos');
        const commentsEl = doc.querySelector('dd.comments');
        const hitsEl = doc.querySelector('dd.hits');

        const words = parseInt(wordsEl?.textContent?.replace(/,/g, '') || '0', 10);
        const kudos = parseInt(kudosEl?.textContent?.replace(/,/g, '') || '0', 10);
        const comments = parseInt(commentsEl?.textContent?.replace(/,/g, '') || '0', 10);
        const hits = parseInt(hitsEl?.textContent?.replace(/,/g, '') || '0', 10);

        // Get tags from the work page (more reliable)
        const fandoms = Array.from(doc.querySelectorAll('dd.fandom a.tag, h5.fandoms a.tag')).map(a => a.textContent?.trim());
        const relationships = Array.from(doc.querySelectorAll('dd.relationship a.tag, li.relationships a.tag')).map(a => a.textContent?.trim());
        const freeformTags = Array.from(doc.querySelectorAll('dd.freeform a.tag, li.freeforms a.tag'))
            .map(a => a.textContent?.trim())
            .filter(tag => !ARCHIVE_WARNINGS.includes(tag));

        // BONUS: Get kudos givers for potential "loyal readers" data
        // AO3 has the kudos list in various places - try multiple selectors
        let kudosGivers = [];

        // Try the #kudos paragraph (most common location at bottom of work page)
        const kudosP = doc.querySelector('#kudos');
        if (kudosP) {
            kudosGivers = Array.from(kudosP.querySelectorAll('a[href*="/users/"]'))
                .map(a => a.textContent?.trim())
                .filter(name => name && name.length > 0);
            debugLog('   Kudos section found via #kudos, found', kudosGivers.length, 'givers');
        }

        // Try p.kudos or span.kudos
        if (kudosGivers.length === 0) {
            const kudosAlt = doc.querySelector('p.kudos, span.kudos, div.kudos');
            if (kudosAlt) {
                kudosGivers = Array.from(kudosAlt.querySelectorAll('a[href*="/users/"]'))
                    .map(a => a.textContent?.trim())
                    .filter(name => name && name.length > 0);
                debugLog('   Kudos section found via .kudos class, found', kudosGivers.length, 'givers');
            }
        }

        // Try looking for kudos section by finding "left kudos" text
        if (kudosGivers.length === 0) {
            const allPs = doc.querySelectorAll('p');
            for (const p of allPs) {
                if (p.textContent?.includes('left kudos on this work')) {
                    kudosGivers = Array.from(p.querySelectorAll('a[href*="/users/"]'))
                        .map(a => a.textContent?.trim())
                        .filter(name => name && name.length > 0);
                    debugLog('   Kudos section found via "left kudos" text, found', kudosGivers.length, 'givers');
                    break;
                }
            }
        }

        return {
            title, workUrl, pubDateStr, statusDateStr, pubYear, statusYear,
            words, kudos, comments, hits, fandoms, relationships, freeformTags,
            kudosGivers: [...new Set(kudosGivers)],
            anonymous: /^Anonymous(?:\s|$)/i.test(doc.querySelector('h3.byline')?.textContent.trim() || '') &&
                !doc.querySelector('h3.byline a[rel="author"]'),
            unrevealed
        };
    }

    // Rounding cumulative shares keeps the sum exact even for a one-kudos work.
    function annualShare(total, before, after, duration) {
        return Math.round(total * after / duration) - Math.round(total * before / duration);
    }

    function addCreatorWork(work, aggregateOnly = false) {
        const {
            title, workUrl, pubDateStr, statusDateStr, pubYear, statusYear,
            words, kudos, comments, hits, fandoms, relationships, freeformTags, kudosGivers
        } = work;
        const pubDate = parseAO3DateToDate(pubDateStr);
        const statusDate = parseAO3DateToDate(statusDateStr) || pubDate;

        // Calculate days in each year for proportional allocation
        const daysPerYear = calculateDaysPerYear(pubDate, statusDate);
        const totalDays = Object.values(daysPerYear).reduce((sum, d) => sum + d, 0);

        debugLog('   Days per year:', daysPerYear, '| Total:', totalDays, 'days');

        // Only store debug info when debugging is enabled
        if (CONFIG.DEBUG_MODE && !aggregateOnly) {
            allWorksDebug.push({
                title,
                url: workUrl,
                publishedRaw: pubDateStr,
                publishedYear: pubYear,
                publishedDate: pubDate?.toISOString()?.split('T')[0],
                statusRaw: statusDateStr,
                statusYear: statusYear,
                statusDate: statusDate?.toISOString()?.split('T')[0],
                daysPerYear: JSON.stringify(daysPerYear),
                totalDays,
                words,
                kudos,
                comments,
                hits
            });
        }

        let elapsed = 0;
        for (const [yearStr, days] of Object.entries(daysPerYear)) {
            const year = Number(yearStr);
            initYear(year);
            const c = yearlyStats[year].creator;
            const allocatedWords = annualShare(words, elapsed, elapsed + days, totalDays);
            const allocatedKudos = annualShare(kudos, elapsed, elapsed + days, totalDays);
            const allocatedHits = annualShare(hits, elapsed, elapsed + days, totalDays);
            elapsed += days;
            if (aggregateOnly) {
                c.kudos += allocatedKudos;
                c.aggregateOnlyActivity = true;
                continue;
            }
            if (year === pubYear) c.published++;
            c.works++;
            c.words += allocatedWords;
            c.kudos += allocatedKudos;
            c.hits += allocatedHits;

            // Work cards show lifetime stats. Annual comments come from the inbox.
            c.topWorks.push({ title, url: workUrl, kudos, comments, hits });
            fandoms.forEach(f => addToCounter(c.fandoms, f, allocatedWords));
            for (const relationship of new Set(relationships)) {
                addToCounter(c.relationships, relationship, allocatedWords);
                addToCounter(c.relationshipWorks, relationship);
            }
            freeformTags.forEach(t => addToCounter(c.tags, t, 1));

            // Track kudos givers for this year
            // For simplicity, we add them to all years the work spans
            kudosGivers.forEach(giver => addToCounter(c.kudosGivers, giver, 1));
        }
    }

    // Inbox timestamps may be exact, or rounded phrases such as "about a month ago".
    function commentYear(stamp, now = new Date()) {
        if (!stamp) return null;
        // A translator may rewrite the relative label while leaving its timestamp intact.
        const text = stamp.textContent.trim().replace(/(\d+)\s*天前/g, '$1 days ago');
        for (const value of [stamp.getAttribute('datetime'), stamp.querySelector('time')?.dateTime,
            stamp.title, text]) {
            if (/\d+\s+(?:seconds?|minutes?|hours?|days?|weeks?|months?|years?)\b/i.test(value || '')) continue;
            const year = extractYear(value);
            if (year) return year;
        }
        if (/\b(today|just now)\b/i.test(text)) return now.getFullYear();
        const match = text.toLowerCase().replace(/yesterday/, '1 day ago')
            .match(/\b(\d+|an?|one)\s+(second|minute|hour|day|week|month|year)s?\b/);
        if (!match) return null;
        const n = Number(match[1]) || 1;
        const unit = match[2];
        const date = new Date(now);
        if (unit === 'year' || unit === 'month') {
            // Avoid rolling Dec 31 forward when subtracting months from a 31st.
            date.setDate(1);
            date.setMonth(date.getMonth() - n * (unit === 'year' ? 12 : 1));
        } else if (unit === 'day' || unit === 'week') {
            date.setDate(date.getDate() - n * (unit === 'week' ? 7 : 1));
        } else {
            date.setTime(date.getTime() - n * { hour: 3600, minute: 60, second: 1 }[unit] * 1000);
        }
        return date.getFullYear();
    }

    function inboxRowId(item) {
        return item.id.match(/^(?:feedback_)?comment_(\d+)$/)?.[1]
            || item.querySelector('a[href*="/comments/"]')?.getAttribute('href').match(/\/comments\/(\d+)/)?.[1];
    }

    function readComments(doc, myUsername, previous) {
        const items = [];
        let cached = 0, skipped = 0;
        function recover(id, workId) {
            const prior = id && previous?.get(id);
            if (prior?.year && (!workId || workId === prior.workId)) {
                items.push(prior);
                cached++;
            } else {
                skipped++;
            }
        }
        for (const item of doc.querySelectorAll('#main li.comment, #main #inbox-form li[role="article"], #main li[id^="feedback_comment_"]')) {
            const heading = item.querySelector('h4.heading');
            if (!heading) {
                if (item.querySelector('.message')) continue; // hidden for review
                recover(inboxRowId(item));
                continue;
            }
            const workLink = heading.querySelector('a[href*="/works/"]');
            const workId = workLink?.getAttribute('href').match(/\/works\/(\d+)/)?.[1];
            if (!workId) continue; // Admin posts, tags and deleted works.
            const author = heading.querySelector('a[href*="/users/"]');
            const login = author?.getAttribute('href').match(/\/users\/([^/?#]+)/)?.[1];
            if (login?.toLowerCase() === myUsername.toLowerCase() ||
                item.querySelector('.anonymous.icon, .icon .anonymous') ||
                (!author && /^Anonymous Creator\b/i.test(heading.textContent.trim()))) continue;
            const year = commentYear(item.querySelector('.posted.datetime, .datetime, time[datetime]'));
            const id = inboxRowId(item);
            if (!year || !id) {
                recover(id, workId);
                continue;
            }
            // Count guests in the total without conflating anonymous identities in rankings.
            items.push({ id, workId, year, commenterName: author?.textContent.trim() || null });
        }
        return { items, cached, skipped };
    }

    function isMatureReading(item) {
        const symbols = item.querySelector('.required-tags');
        const rating = (symbols || item).querySelector('span.rating');
        if (!rating) return false;
        if (rating.classList.contains('rating-explicit') || rating.classList.contains('rating-mature')) return true;
        if (Array.from(rating.classList).some(name => name.startsWith('rating-'))) return false;
        return /^(mature|explicit)$/i.test((rating.title || rating.textContent).trim());
    }

    function readHistory(doc, page) {
        const readings = [];
        doc.querySelectorAll('li.reading').forEach((item, index) => {
            const viewed = item.querySelector('h4.viewed.heading')?.textContent || '';
            const year = extractYear(viewed);
            if (!year) return;

            const link = item.querySelector('h4.heading a[href*="/works/"]');
            const workId = link?.getAttribute('href').match(/\/works\/(\d+)/)?.[1]
                || item.id.match(/^work_(\d+)$/)?.[1];
            // Deleted works retain a reading ID in AO3's removal form. Never
            // submit the form or use its page number as part of the identity.
            const form = item.querySelector('form[action*="/readings/"]');
            const readingId = form?.getAttribute('action').match(/\/readings\/(\d+)/)?.[1]
                || item.querySelector('input[type="hidden"][name="reading"]')?.value.match(/^\d+$/)?.[0]
                || item.querySelector('a[href*="/readings/"]')?.getAttribute('href').match(/\/readings\/(\d+)/)?.[1];
            const visits = viewed.match(/Visited\s+([\d,]+)\s+time/i);
            const tags = selector => Array.from(item.querySelectorAll(selector), a => a.textContent.trim());
            readings.push({
                readingId,
                ...(item.classList.contains('deleted') ? { deletedWork: true } : {}),
                id: workId || (readingId ? 'reading-' + readingId : 'missing-' + year + '-' + page + '-' + index),
                year,
                title: link?.textContent.trim() || 'Unknown Work',
                url: workId ? location.origin + '/works/' + workId : '#',
                visits: visits ? Number(visits[1].replace(/,/g, '')) : 1,
                words: Number(item.querySelector('dd.words')?.textContent.replace(/,/g, '')) || 0,
                mature: isMatureReading(item),
                author: item.querySelector('h4.heading a[rel="author"]')?.textContent.trim(),
                fandoms: tags('h5.fandoms a.tag'),
                relationships: tags('li.relationships a.tag'),
                tags: tags('li.freeforms a.tag').filter(tag => !ARCHIVE_WARNINGS.includes(tag))
            });
        });
        return readings;
    }

    function addReading(item) {
        initYear(item.year);
        const r = yearlyStats[item.year].reader;
        r.fics++;
        r.words += item.words;
        if (item.mature) r.matureClicks += item.visits;
        r.workVisits[item.id] = { title: item.title, url: item.url, visits: item.visits };
        if (item.author) {
            if (!r.authors[item.author]) {
                r.authors[item.author] = { works: 0, visits: 0, topWork: null, topWorkVisits: 0 };
            }
            const author = r.authors[item.author];
            author.works++;
            author.visits += item.visits;
            if (item.visits > author.topWorkVisits) {
                author.topWork = item.title;
                author.topWorkVisits = item.visits;
            }
        }
        item.fandoms.forEach(tag => addToCounter(r.fandoms, tag));
        item.relationships.forEach(tag => addToCounter(r.relationships, tag));
        item.tags.forEach(tag => addToCounter(r.tags, tag));
    }

    // ==================== MAIN SCAN ====================

    function showNotes(snapshot) {
        const notes = document.getElementById('journey-notes');
        if (!notes) return;
        const counts = snapshot?.issues || {};
        const parts = [];
        if (counts.cachedWorks) parts.push('Works from cache ' + counts.cachedWorks);
        if (counts.listedWorks) parts.push('Works from list only ' + counts.listedWorks);
        if (counts.skippedWorks) parts.push('Works without dates excluded from writing totals ' + counts.skippedWorks);
        if (counts.cachedComments) parts.push('Comments from cache ' + counts.cachedComments);
        if (counts.skippedComments) parts.push('Comments skipped ' + counts.skippedComments);
        if (parts.length) parts.push('Refresh to retry');
        if (snapshot?.unsaved) parts.unshift('Storage full. Report not saved. Export before freeing space and refreshing.');
        notes.textContent = parts.join(' · ');
    }

    function showAnonymousChoice(snapshot, username) {
        carouselListeners?.abort();
        yearlyStats = {};
        allWorksDebug = [];
        if (CONFIG.DEBUG_MODE) {
            window.ao3JourneyData = yearlyStats;
            window.ao3WorksDebug = allWorksDebug;
        }
        completedUser = username;
        displayedAt = snapshot.savedAt;
        const wrapper = document.getElementById('journey-wrapper');
        wrapper.classList.remove('annual-report-active', 'year-selected');
        document.getElementById('journey-header').classList.remove('hidden');
        document.getElementById('year-tabs').textContent = '';
        document.getElementById('annual-report-banner').textContent = '';
        document.getElementById('journey-anonymous-mode').hidden = true;
        document.getElementById('export-journey').classList.remove('visible');
        document.getElementById('refresh-journey').classList.add('visible');
        document.getElementById('progress-view').style.display = 'none';
        document.getElementById('results-view').style.display = 'block';
        const content = document.getElementById('year-content');
        content.innerHTML = `
            <section id="journey-anonymous-choice" aria-labelledby="journey-anonymous-title">
                <h3 id="journey-anonymous-title">Anonymous works privacy</h3>
                <p>Your account has anonymous works. Choose what this report includes. The same choice applies to the report and exported images.</p>
                <button type="button" data-anonymous-mode="all"><strong>Show anonymous works</strong>Include them in all creator statistics, including titles and rankings.</button>
                <button type="button" data-anonymous-mode="totals"><strong>Include only Kudos and comment totals</strong>Exclude work details, counts, words, hits, tags and all rankings.</button>
                <button type="button" data-anonymous-mode="none"><strong>Exclude anonymous works</strong>Exclude them from all creator statistics, including Kudos and comments.</button>
            </section>`;
        content.querySelectorAll('[data-anonymous-mode]').forEach(button => {
            button.addEventListener('click', () => {
                if (getLoggedInUsername() !== username || currentSnapshot !== snapshot) return;
                anonymousMode = button.dataset.anonymousMode;
                displaySnapshot(snapshot, username);
            });
        });
        document.getElementById('journey-overlay').scrollTop = 0;
        showNotes(snapshot);
    }

    function displaySnapshot(snapshot, username) {
        if (completedUser !== username) anonymousMode = null;
        currentSnapshot = snapshot;
        const hasAnonymous = Array.from(snapshot.works.values()).some(work => work.anonymous);
        if (!hasAnonymous) anonymousMode = null;
        if (hasAnonymous && !anonymousMode) {
            showAnonymousChoice(snapshot, username);
            return;
        }
        const toggle = document.getElementById('journey-anonymous-mode');
        toggle.hidden = !hasAnonymous;
        toggle.onclick = () => {
            if (getLoggedInUsername() !== username || document.getElementById('export-journey').disabled) return;
            anonymousMode = null;
            displaySnapshot(currentSnapshot, username);
        };
        const wrapper = document.getElementById('journey-wrapper');
        const overlay = document.getElementById('journey-overlay');
        const selected = wrapper.querySelector('.year-tab.active')?.dataset.year;
        const page = wrapper.querySelector('.page-dot.active')?.dataset.page;
        const scrollTop = overlay.scrollTop;

        yearlyStats = {};
        allWorksDebug = [];
        for (const work of snapshot.works.values()) {
            if (work.pubYear && (!work.anonymous || anonymousMode !== 'none')) {
                addCreatorWork(work, work.anonymous && anonymousMode === 'totals');
            }
        }
        if (snapshot.works.size) {
            for (const { workId, year, commenterName } of snapshot.comments.values()) {
                const work = snapshot.works.get(workId);
                if (!work || (work.anonymous && anonymousMode === 'none')) continue;
                initYear(year);
                const creator = yearlyStats[year].creator;
                creator.comments++;
                if (work.anonymous && anonymousMode === 'totals') creator.aggregateOnlyActivity = true;
                else if (commenterName) addToCounter(creator.commenters, commenterName);
            }
        }
        if (!snapshot.historyDisabled) {
            addAnnualReadings(snapshot);
        }

        if (CONFIG.DEBUG_MODE) {
            window.ao3JourneyData = yearlyStats;
            window.ao3WorksDebug = allWorksDebug;
        }
        carouselListeners?.abort();
        document.getElementById('journey-header').classList.remove('hidden');
        document.getElementById('annual-report-banner').textContent = '';
        wrapper.classList.remove('annual-report-active');
        renderResults();
        completedUser = username;
        displayedAt = snapshot.savedAt;
        showNotes(snapshot);

        // Retain the reader's place when the background update finishes.
        if (selected && yearlyStats[selected]) {
            wrapper.querySelector('.year-tab[data-year="' + selected + '"]')?.click();
        } else if (yearlyStats[CONFIG.REPORT_YEAR] && hasConfirmedAnnualReport) {
            document.getElementById('confirm-yes-btn')?.click();
            if (page) wrapper.querySelector('.page-dot[data-page="' + page + '"]')?.click();
        }
        overlay.scrollTop = scrollTop;
    }

    function savedTime(snapshot) {
        return snapshot.savedAt ? new Date(snapshot.savedAt).toLocaleString() : '';
    }

    async function waitForExport(button) {
        const until = Date.now() + 60000;
        while (button.disabled) {
            if (Date.now() >= until) throw new Error('Export timed out. Reload the page and retry.');
            await sleep(100);
        }
    }

    async function startScan(forceFullScan = false) {
        if (isScanning) return;
        const refreshBtn = document.getElementById('refresh-journey');
        const exportBtn = document.getElementById('export-journey');
        const status = document.getElementById('journey-sync');
        let step = document.getElementById('journey-sync-step');
        const recheck = document.getElementById('journey-recheck');
        const conflict = 'Report interface changed. Enable one copy, pause translation and reload.';
        if (!refreshBtn || !exportBtn || !status || !recheck || !document.getElementById('progress-status')) {
            alert(conflict);
            return;
        }
        function clearReport() {
            showNotes(null);
            yearlyStats = {};
            allWorksDebug = [];
            if (CONFIG.DEBUG_MODE) {
                window.ao3JourneyData = yearlyStats;
                window.ao3WorksDebug = allWorksDebug;
            }
            completedUser = null;
            currentSnapshot = null;
            anonymousMode = null;
            document.getElementById('journey-anonymous-mode').hidden = true;
            hasConfirmedAnnualReport = false;
            status.textContent = '';
            document.getElementById('journey-header').classList.remove('hidden');
            document.getElementById('journey-wrapper').classList.remove('year-selected', 'annual-report-active');
            document.getElementById('year-tabs').textContent = '';
            document.getElementById('annual-report-banner').textContent = '';
            document.getElementById('year-content').textContent = '';
            document.getElementById('results-view').style.display = 'none';
            document.getElementById('progress-view').style.display = 'block';
            exportBtn.classList.remove('visible');
            refreshBtn.classList.remove('visible');
        }

        isScanning = true;
        let db;
        try {
            if (!step) {
                step = document.createElement('span');
                step.id = 'journey-sync-step';
                status.after(step);
            }
            step.textContent = '';
            refreshBtn.disabled = true;
            recheck.hidden = true;
            const username = getLoggedInUsername();
            document.getElementById('journey-title').textContent = username ? `${username}’s AO3 Journey` : 'AO3 Journey';
            if (!username || completedUser !== username) clearReport();
            if (!username) {
                updateProgress('Please log in to AO3 first', 'Sign in and reopen Journey. If already signed in, pause translation and reload.', 0);
                return;
            }
            updateProgress('Preparing scan...', 'Checking saved progress', 0);
            db = await openScanDatabase(username);
            const revision = (await readState(db, 'revision')) || 0;
            const cache = await readState(db, 'cache');
            if (cache?.format === SCAN_FORMAT && cache.anonymousScanVersion === 1 && (!completedUser || cache.savedAt !== displayedAt)) {
                await waitForExport(exportBtn);
                assertAccount(username);
                displaySnapshot(cache, username);
            }
            if (completedUser) {
                const timestamp = cache && savedTime(cache);
                status.textContent = timestamp ? 'Updating · Saved ' + timestamp : 'Updating saved report…';
            }

            const snapshot = await runScan(db, username, forceFullScan, cache, revision);
            // Avoid replacing the report while html2canvas is cloning it.
            await waitForExport(exportBtn);
            assertAccount(username);
            displaySnapshot(snapshot, username);
            status.textContent = snapshot.historyDisabled
                ? 'History is turned off. Only creator data is shown. Enable History in Preferences to include reading.'
                : snapshot.unsaved ? 'Temporary report' : 'Updated · ' + savedTime(snapshot);
        } catch (error) {
            console.error('[AO3 Journey] Scan paused:', error);
            if (error.name === 'AccountChanged') {
                clearReport();
                document.getElementById('journey-title').textContent = 'AO3 Journey';
            }
            if (error.name === 'HistoryMismatch' && completedUser) {
                status.textContent = error.message;
                return;
            }
            const detail = error.name === 'QuotaExceededError'
                ? 'Browser storage is full. Free space before retrying.'
                : error instanceof TypeError ? conflict : String(error.message || conflict).replace(/https?:\/\/\S+/g, 'AO3');
            if (completedUser) {
                status.textContent = 'Showing saved report · Update paused. ' + detail;
            } else {
                updateProgress('Scan paused · Close and reopen Journey to retry', detail);
            }
        } finally {
            isScanning = false;
            refreshBtn.disabled = false;
            recheck.hidden = !completedUser;
            if (step) step.textContent = '';
            db?.close();
        }
    }

    // ==================== RENDERING ====================

    function yearHeading(title, username) {
        return `<h3 class="section-title">
            <span class="year-brand">
                <img src="/images/ao3_logos/logo_42.png" alt="">
                <span class="year-brand-full">Archive of Our Own</span>
            </span>
            <span class="year-heading">
                <span>${title}</span>
                ${username ? `<small>${escapeHtml(username)}</small>` : ''}
            </span>
        </h3>`;
    }

    function yearNumber(value) {
        const text = value.toLocaleString();
        return `<div class="stat-value${text.length > 9 ? ' long-number' : ''}">${text}</div>`;
    }

    // Local line icons keep the subsection labels consistent in PNG exports.
    const YEAR_ICONS = {
        trophy: '<path d="M8 3h8v9a4 4 0 0 1-8 0zM8 5H3v2a5 5 0 0 0 5 5m8-7h5v2a5 5 0 0 1-5 5m-4 4v5m-4 0h8"/>',
        readers: '<circle cx="9" cy="8" r="4"/><path d="M2 20v-1a6 5 0 0 1 6-5h2a6 5 0 0 1 6 5v1m0-16a4 4 0 0 1 0 8m2 3q4 1 4 5"/>',
        circles: '<circle cx="9" cy="10" r="7"/><circle cx="15" cy="14" r="7"/>',
        heart: '<path d="M12 21L4 13C-3 5 7 0 12 7 17 0 27 5 20 13Z"/>',
        book: '<path d="M12 6Q6 3 2 5v14q4-2 10 1 6-3 10-1V5q-4-2-10 1v14"/>',
        tag: '<path d="M3 3h9l10 10-9 9L3 12z"/><circle cx="8" cy="8" r="1"/>',
        kudos: '<path fill="#a92136" d="M12 21L4 13C-3 5 7 0 12 7 17 0 27 5 20 13Z"/>',
        comments: '<path d="M5 18A9 8 0 1 1 10 20L4 22z"/><path d="M8 10h8m-8 4h5"/>'
    };

    function yearIcon(name, color, alt = '') {
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"
            fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${YEAR_ICONS[name]}</svg>`;
        return `<img alt="${alt}" src="data:image/svg+xml,${encodeURIComponent(svg)}">`;
    }

    function renderTopItems(obj, limit = 3, formatValue = null) {
        const sorted = Object.entries(obj)
            .sort((a, b) => b[1] - a[1])
            .slice(0, limit);
        
        if (sorted.length === 0) {
            return '<div class="empty-state">No data yet</div>';
        }
        
        return sorted.map(([name, value]) => {
            const displayValue = formatValue ? formatValue(value) : value;
            return `<div class="list-item">
                <span class="list-item-title">${escapeHtml(name)}</span>
                <span class="list-item-value">${displayValue}</span>
            </div>`;
        }).join('');
    }

    function escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    function formatWords(num) {
        if (num >= 1000000) return (num / 1000000).toFixed(1) + 'M';
        if (num >= 1000) return (num / 1000).toFixed(1) + 'k';
        return num.toString();
    }

    /**
     * Render the confirmation UI (mimics AO3's adult content warning exactly)
     */
    function renderConfirmationUI(year = CONFIG.REPORT_YEAR) {
        return `
            <div class="report-confirm-view active" data-year="confirm-${year}">
                <div class="confirm-container">
                    <div class="confirm-branding">
                        <img src="https://archiveofourown.org/images/ao3_logos/logo_42.png" alt="AO3" class="confirm-branding-logo">
                        <span class="confirm-branding-text">Archive of Our Own</span>
                    </div>
                    <div class="confirm-warning-box">
                        <div class="confirm-warning-text">
                            This work could have adult content. If you continue, you have agreed that you are willing to see such content.
                        </div>
                    </div>
                    
                    <div class="confirm-buttons">
                        <button class="confirm-btn yes" id="confirm-yes-btn">Yes, Continue</button>
                        <button class="confirm-btn no" id="confirm-no-btn">No, Go Back</button>
                    </div>
                    
                    <div class="confirm-subtitle">
                        If you accept cookies from our site and you choose "Yes, Continue", you will not be asked again during this session (that is, until you close your browser). If you log in you can store your preference and never be asked again.
                    </div>
                </div>
            </div>
        `;
    }

    /**
     * Render the annual report
     */
    function renderAnnualReport(year = CONFIG.REPORT_YEAR, username = '') {
        const stats = yearlyStats[year];
        if (!stats) return '';
        
        const c = stats.creator;
        const r = stats.reader;
        
        // Calculate Q - years on AO3
        const allYears = Object.keys(yearlyStats).map(y => parseInt(y, 10)).sort((a, b) => a - b);
        const firstYear = allYears[0];
        const yearsOnAO3 = year - firstYear + 1; // Q
        
        // Creator stats
        const hasCreatorData = c && (c.works > 0 || c.comments > 0 || c.aggregateOnlyActivity);
        let A = '—', B = 0, C = 0, D = '0.0', E = 0, F = 0, G = '—', I = 0;
        let R = 0, S = 0, T = '0.0'; // R = works for top relationship, S = words for it, T = books equivalent
        
        if (hasCreatorData) {
            // A - Top relationship (by words), cleaned
            const topRelationship = Object.entries(c.relationships || {}).sort((a, b) => b[1] - a[1])[0];
            A = topRelationship ? cleanRelationshipTag(topRelationship[0]) : '—';
            S = topRelationship ? topRelationship[1] : 0; // Words for this relationship
            T = (S / 27000).toFixed(1); // Books equivalent (The Old Man and the Sea)
            
            R = topRelationship ? c.relationshipWorks[topRelationship[0]] : 0;

            B = c.published; // # works
            C = c.words; // # words
            D = (C / 60000).toFixed(1); // Books equivalent (novels)
            E = c.kudos; // # kudos received
            F = c.comments; // # comments received
            
            // G - Top commenter
            const topCommenter = Object.entries(c.commenters || {}).sort((a, b) => b[1] - a[1])[0];
            G = topCommenter ? topCommenter[0] : '—';
            I = topCommenter ? topCommenter[1] : 0; // Comments by G
        }
        
        // U, V, W, X - Most popular work (by kudos)
        let U = '—', V = 0, W = 0, X = 0;
        if (hasCreatorData && c.topWorks && c.topWorks.length > 0) {
            const sortedByKudos = [...c.topWorks].sort((a, b) => b.kudos - a.kudos);
            if (sortedByKudos.length > 0) {
                const topWork = sortedByKudos[0];
                U = topWork.title;
                V = topWork.hits || 0;
                W = topWork.kudos || 0;
                X = topWork.comments || 0;
            }
        }
        
        // Reader stats
        const J = r.fics; // # works read
        const K = r.words; // # words read
        const L = (K / 1000000).toFixed(1); // Books equivalent
        const M = r.matureClicks; // Proxy: visits to works rated Mature or Explicit.
        const N = (M / 5354).toFixed(1); // Parking lots
        
        // O - Top relationship (reader), cleaned
        const topReaderRelationship = Object.entries(r.relationships || {}).sort((a, b) => b[1] - a[1])[0];
        const O = topReaderRelationship ? cleanRelationshipTag(topReaderRelationship[0]) : '—';
        const P = topReaderRelationship ? topReaderRelationship[1] : 0;
        
        // Y, Z, AA, AB, AC - Favorite author (most visits)
        let Y = '—', Z = 0, AA = 0, AB = '—', AC = 0;
        const topAuthor = Object.entries(r.authors || {}).sort((a, b) => b[1].visits - a[1].visits)[0];
        if (topAuthor) {
            Y = topAuthor[0]; // Author name
            Z = topAuthor[1].works; // # works by this author
            AA = topAuthor[1].visits; // # visits to this author's works
            AB = topAuthor[1].topWork || '—'; // Most viewed work by this author
            AC = topAuthor[1].topWorkVisits || 0; // Views of that work
        }
        
        // The PNG renderer hides pseudo-elements, so keep decorations in the DOM.
        const corners = ['tl', 'tr', 'bl', 'br'].map(pos =>
            `<span aria-hidden="true" class="report-corner ${pos}"></span>`
        ).join('');
        const rule = '<span aria-hidden="true" class="report-rule"></span>';
        const diamond = '<span aria-hidden="true" class="report-diamond"></span>';
        const creatorContent = hasCreatorData ? `
            <div class="page-label">✍️ Creator Report</div>
            <div class="report-section creator">
                ${corners}
                ${B > 0 ? `
                <div class="report-text">
                    <span class="report-emoji">✍️</span> In ${year}, you created <span class="nowrap"><span class="report-highlight coral">${B}</span> ${B === 1 ? 'work' : 'works'}</span> and wrote <span class="nowrap"><span class="report-number">${C.toLocaleString()}</span> words</span>!
                </div>
                ` : c.works ? `
                <div class="report-text">
                    <span class="report-emoji">✍️</span> In ${year}, you continued writing and added <span class="nowrap"><span class="report-number">${C.toLocaleString()}</span> words</span>!
                </div>
                ` : ''}

                ${A !== '—' ? `
                <div class="report-divider"></div>
                
                <div class="report-text">
                    <span class="report-emoji">💕</span> Your most beloved ship is <span class="report-highlight coral">${escapeHtml(A)}</span>. You wrote <span class="nowrap"><span class="report-highlight">${R}</span> ${R === 1 ? 'story' : 'stories'}</span> for them, totaling <span class="nowrap"><span class="report-number">${S.toLocaleString()}</span> words</span>!
                </div>
                ` : ''}

                ${(E > 0 || F > 0 || c.aggregateOnlyActivity) ? `
                ${c.works ? '<div class="report-divider"></div>' : ''}
                <div class="report-text">
                    <span class="report-emoji">❤️</span>
                    ${(E || c.aggregateOnlyActivity) ? `You received <span class="nowrap"><span class="report-number">${E.toLocaleString()}</span> kudos</span>.` : ''}
                    ${(F || c.aggregateOnlyActivity) ? `Your inbox recorded <span class="nowrap"><span class="report-number">${F.toLocaleString()}</span> ${F === 1 ? 'comment' : 'comments'}</span> on your works.` : ''}
                </div>
                ` : ''}

                ${U !== '—' ? `
                <div class="report-text">
                    <span class="report-emoji">🏆</span> Your most popular work, "<span class="report-highlight coral">${escapeHtml(U)}</span>", has accumulated <span class="nowrap"><span class="report-number">${V.toLocaleString()}</span> hits</span>, ${X > 0
                        ? `<span class="nowrap">with <span class="report-highlight">${W}</span> kudos</span> and <span class="nowrap"><span class="report-highlight">${X}</span> ${X === 1 ? 'comment' : 'comments'}</span>!`
                        : `<span class="nowrap">and <span class="report-highlight">${W}</span> readers left kudos</span>!`}
                </div>
                ` : ''}
                
                ${G !== '—' ? `
                <div class="report-text">
                    <span class="report-emoji">🥰</span> Your biggest fan is <span class="report-highlight chestnut">${escapeHtml(G)}</span> — they left <span class="nowrap"><span class="report-highlight">${I}</span> ${I === 1 ? 'comment' : 'comments'}</span>!
                </div>
                ` : ''}
                
                <div class="report-divider"></div>
                
                <div class="report-text report-closing" style="text-align: center; font-size: 17px;">
                    <span class="report-emoji">🏠</span> This year, you helped build this fandom! <span class="report-emoji">🏠</span>
                </div>
            </div>
        ` : '';

        // Use the same reader card on its own or as the second page.
        const readerContent = `
            <div class="page-label">📖 Reader Report</div>
            <div class="report-section reader">
                ${corners}
                <div class="report-text">
                    <span class="report-emoji">📚</span> In ${year}, you read <span class="nowrap"><span class="report-number">${J.toLocaleString()}</span> works</span> totaling <span class="nowrap"><span class="report-number">${K.toLocaleString()}</span> words</span>!
                </div>
                
                <div class="report-divider"></div>
                
                <div class="report-text">
                    <span class="report-emoji">🚗</span> You clicked <span style="font-weight:700; color:${THEME.ink}; font-size:1.1em;">"Yes, Continue"</span> <span class="nowrap"><span class="report-number">${M.toLocaleString()}</span> times</span>${M >= 600 ? ` — enough to fill <span class="nowrap"><span class="report-highlight">${N}</span> parking lots</span>!` : `!`}
                </div>
                
                ${O !== '—' ? `
                <div class="report-divider"></div>
                <div class="report-text" style="font-size: 18px;">
                    <span class="report-emoji">💘</span> Your ship of the year is <span class="report-highlight coral">${escapeHtml(O)}</span> — you read their stories <span class="nowrap"><span class="report-number">${P}</span> times</span>. Do you still love them?
                </div>
                ` : ''}
                
                ${Y !== '—' ? `
                <div class="report-divider"></div>
                <div class="report-text">
                    <span class="report-emoji">👩‍🏫</span> Your favorite author is <span class="report-highlight chestnut">${escapeHtml(Y)}</span> — you read their <span class="nowrap"><span class="report-highlight">${Z}</span> works</span> a total of <span class="nowrap"><span class="report-number">${AA}</span> times</span>. Your favorite is "<span class="report-highlight coral">${escapeHtml(AB)}</span>", which you revisited <span class="nowrap"><span class="report-number">${AC}</span> times</span>!
                </div>
                ` : ''}
                
                <div class="report-divider"></div>
                
                <div class="report-text report-closing" style="text-align: center; font-size: 17px;">
                    <span class="report-emoji">💪</span> Reading is self-care! Keep feeding your soul! <span class="report-emoji">💪</span>
                </div>
            </div>
        `;
        
        // Determine if we need 2 pages
        const hasTwoPages = hasCreatorData && r.fics > 0;
        
        return `
            <div class="annual-report-view" data-year="annual-${year}">
                <div class="annual-report-wrapper">
                    <div class="annual-report-container" tabindex="0">
                        <span class="report-particles" aria-hidden="true" data-html2canvas-ignore="true"></span>
                        <!-- AO3 Branding -->
                        <div class="report-branding">
                            <img src="https://archiveofourown.org/images/ao3_logos/logo_42.png" alt="AO3" class="report-branding-logo">
                            <span class="report-branding-text">Archive of Our Own</span>
                        </div>
                        <!-- Fixed Header -->
                        <div class="report-header">
                            <div class="report-year">${year}</div>
                            <div class="report-subtitle">${rule}${diamond}<span>Annual Report</span>${diamond}${rule}</div>
                            <div class="years-badge">
                                <span aria-hidden="true" class="report-badge-ring"></span>
                                <span class="report-emoji">✨</span>
                                ${username ? `<strong>${username}</strong>, ` : ''}This is your <span class="report-number">${yearsOnAO3}</span>${yearsOnAO3 === 1 ? 'st' : yearsOnAO3 === 2 ? 'nd' : yearsOnAO3 === 3 ? 'rd' : 'th'} year on AO3!
                                <span class="report-emoji">✨</span>
                            </div>
                        </div>
                        
                        <!-- Swipeable Carousel -->
                        <div class="report-carousel" data-pages="${hasTwoPages ? 2 : 1}">
                            <div class="report-carousel-track">
                                <div class="report-page" data-page="1">
                                    ${hasCreatorData ? creatorContent : readerContent}
                                </div>
                                ${hasTwoPages ? `
                                <div class="report-page" data-page="2">
                                    ${readerContent}
                                </div>
                                ` : ''}
                            </div>
                            <div class="report-footer">
                                <div class="report-decoration">✦ ✦ ✦</div>
                                <div class="report-quote">Keep writing fanfic until you're 80!</div>
                                <div class="report-blessing">May you always love, always be free</div>
                                <div class="report-decoration-end">🌸</div>
                            </div>
                        </div>
                    
                    ${hasTwoPages ? `
                    <!-- Page Indicators -->
                    <div class="page-indicators">
                        <div class="page-dot active" data-page="1"></div>
                        <div class="page-dot" data-page="2"></div>
                    </div>
                    
                        <!-- Swipe Hint (Page 1 only) -->
                        <div class="swipe-hint">→ Swipe for reader stats</div>
                        ` : ''}
                    </div>
                </div>
            </div>
        `;
    }
    
    /**
     * Initialize carousel swipe functionality
     */
    function initCarouselSwipe(shouldFocus = true) {
        const carousel = document.querySelector('.report-carousel');
        const container = document.querySelector('.annual-report-container');
        if (!carousel || carousel.dataset.bound) return;
        carousel.dataset.bound = 'true';
        carouselListeners = new AbortController();
        
        const track = carousel.querySelector('.report-carousel-track');
        const dots = document.querySelectorAll('.page-dot');
        const hint = document.querySelector('.swipe-hint');
        const pageCount = parseInt(carousel.dataset.pages) || 1;
        
        if (pageCount < 2) return;
        
        let currentPage = 1;
        let startX = 0;
        let currentX = 0;
        let isDragging = false;
        
        // Don't resize the visible report while saving. Swiping also dismisses the hint.
        if (hint) {
            setTimeout(() => {
                if (!hint.closest('[aria-busy="true"]')) hint.classList.add('hidden');
            }, 3000);
        }
        
        function goToPage(page) {
            if (document.getElementById('export-journey').disabled) return;
            currentPage = Math.max(1, Math.min(page, pageCount));
            const offset = (currentPage - 1) * -100;
            track.style.transform = `translateX(${offset}%)`;
            
            // Update dots
            dots.forEach(dot => {
                dot.classList.toggle('active', parseInt(dot.dataset.page) === currentPage);
            });
            
            // Hide hint when leaving page 1
            if (currentPage > 1 && hint) {
                hint.classList.add('hidden');
            }
        }
        
        // Touch events
        carousel.addEventListener('touchstart', (e) => {
            startX = e.touches[0].clientX;
            currentX = startX;
            isDragging = true;
            track.style.transition = 'none';
        }, { passive: true });
        
        carousel.addEventListener('touchmove', (e) => {
            if (!isDragging) return;
            currentX = e.touches[0].clientX;
            const diff = currentX - startX;
            const offset = (currentPage - 1) * -100 + (diff / carousel.offsetWidth) * 100;
            track.style.transform = `translateX(${offset}%)`;
        }, { passive: true });
        
        carousel.addEventListener('touchend', () => {
            if (!isDragging) return;
            isDragging = false;
            track.style.transition = 'transform 0.3s ease-in-out';
            
            const diff = currentX - startX;
            const threshold = carousel.offsetWidth * 0.2; // 20% threshold
            
            if (diff < -threshold && currentPage < pageCount) {
                goToPage(currentPage + 1);
            } else if (diff > threshold && currentPage > 1) {
                goToPage(currentPage - 1);
            } else {
                goToPage(currentPage); // Snap back
            }
            
            startX = 0;
            currentX = 0;
        });
        
        // Click on dots
        dots.forEach(dot => {
            dot.addEventListener('click', () => {
                goToPage(parseInt(dot.dataset.page));
            });
        });
        
        // Mouse events for desktop
        carousel.addEventListener('mousedown', (e) => {
            startX = e.clientX;
            currentX = startX;
            isDragging = true;
            track.style.transition = 'none';
            e.preventDefault();
        });
        
        document.addEventListener('mousemove', (e) => {
            if (!isDragging) return;
            currentX = e.clientX;
            const diff = currentX - startX;
            const offset = (currentPage - 1) * -100 + (diff / carousel.offsetWidth) * 100;
            track.style.transform = `translateX(${offset}%)`;
        }, { signal: carouselListeners.signal });
        
        document.addEventListener('mouseup', () => {
            if (!isDragging) return;
            isDragging = false;
            track.style.transition = 'transform 0.3s ease-in-out';
            
            const diff = currentX - startX;
            const threshold = carousel.offsetWidth * 0.2;
            
            if (diff < -threshold && currentPage < pageCount) {
                goToPage(currentPage + 1);
            } else if (diff > threshold && currentPage > 1) {
                goToPage(currentPage - 1);
            } else {
                goToPage(currentPage);
            }
            
            startX = 0;
            currentX = 0;
        }, { signal: carouselListeners.signal });
        
        // Keyboard navigation
        if (container) {
            container.addEventListener('keydown', (e) => {
                if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
                    e.preventDefault();
                    goToPage(currentPage + 1);
                } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
                    e.preventDefault();
                    goToPage(currentPage - 1);
                }
            });
            // Focus container for keyboard navigation
            if (shouldFocus) container.focus();
        }
    }

    function renderResults() {
        document.getElementById('progress-view').style.display = 'none';
        document.getElementById('results-view').style.display = 'block';
        
        // Show export and refresh buttons when results are ready
        const exportBtn = document.getElementById('export-journey');
        const refreshBtn = document.getElementById('refresh-journey');
        if (exportBtn) {
            exportBtn.classList.add('visible');
        }
        if (refreshBtn) {
            refreshBtn.classList.add('visible');
        }
        
        const sortedYears = Object.keys(yearlyStats).sort((a, b) => b - a);
        const wrapper = document.getElementById('journey-wrapper');
        wrapper.classList.toggle('year-selected', sortedYears.length > 0 && !yearlyStats[CONFIG.REPORT_YEAR]);
        
        if (sortedYears.length === 0) {
            exportBtn?.classList.remove('visible');
            document.getElementById('year-tabs').innerHTML = '';
            document.getElementById('year-content').innerHTML = `
                <div class="empty-state" style="text-align:center;padding:40px;color:${THEME.muted};">
                    <div style="font-size:48px;margin-bottom:20px;">📭</div>
                    <div style="font-size:18px;font-weight:600;margin-bottom:15px;color:${THEME.accent};">No Data Found</div>
                    <div style="font-size:14px;line-height:1.6;max-width:400px;margin:0 auto;">
                        <p>We couldn't find any reading history or published works.</p>
                        <p style="margin-top:15px;"><strong>To enable history tracking:</strong></p>
                        <p>Go to <strong>My Dashboard → Preferences → Misc</strong>, then click <strong>"Turn on History"</strong> to enable future tracking.</p>
                    </div>
                </div>
            `;
            return;
        }
        
        // Check if we have data for the featured year
        const hasAnnualReport = yearlyStats[CONFIG.REPORT_YEAR] !== undefined;
        
        // Render annual report banner separately (if the featured year exists)
        const bannerEl = document.getElementById('annual-report-banner');
        if (hasAnnualReport && bannerEl) {
            bannerEl.innerHTML = `<div class="annual-report-tab active" data-year="annual-${CONFIG.REPORT_YEAR}">✨ ${CONFIG.REPORT_YEAR} Annual Report</div>`;
        } else if (bannerEl) {
            bannerEl.innerHTML = '';
        }
        
        // Render year tabs (all available years)
        const tabsHtml = sortedYears.map((year, i) => 
            `<div class="year-tab ${!hasAnnualReport && i === 0 ? 'active' : ''}" data-year="${year}">${year}</div>`
        ).join('');
        document.getElementById('year-tabs').innerHTML = tabsHtml;
        
        // Get username for the annual report
        const username = getLoggedInUsername() || '';
        
        // Render year content with confirmation + annual report first
        let contentHtml = '';
        if (hasAnnualReport) {
            contentHtml += renderConfirmationUI(CONFIG.REPORT_YEAR);
            contentHtml += renderAnnualReport(CONFIG.REPORT_YEAR, username);
        }
        // When annual report exists, NO year view should be active initially
        contentHtml += sortedYears.map((year, i) => {
            const stats = yearlyStats[year];
            const c = stats.creator;
            const r = stats.reader;
            // Only set active if no annual report AND this is the first year
            const isActive = !hasAnnualReport && i === 0;
            
            // Get top works
            const topWorks = [...c.topWorks]
                .sort((a, b) => b.kudos - a.kudos)
                .slice(0, 3);
            
            // Get top commenters
            const topCommenters = Object.entries(c.commenters)
                .sort((a, b) => b[1] - a[1])
                .slice(0, 3);
            
            // Get top kudos givers
            const topKudosGivers = Object.entries(c.kudosGivers || {})
                .sort((a, b) => b[1] - a[1])
                .slice(0, 3);
            
            // Get top revisited works
            const topRevisited = Object.values(r.workVisits)
                .sort((a, b) => b.visits - a.visits)
                .slice(0, 5);
            
            const hasCreatorData = c.works > 0 || c.comments > 0 || c.aggregateOnlyActivity;
            const hasReaderData = r.fics > 0;
            
            return `
                <div class="year-view ${isActive ? 'active' : ''}" data-year="${year}">
                    ${hasCreatorData ? `
                    <div class="section-card creator">
                        ${yearHeading(`✍️ ${year} Creator Journey`, username)}
                        
                        <div class="stats-grid">
                            <div class="stat-box">
                                <div class="stat-label">Works Active</div>
                                ${yearNumber(c.works)}
                        </div>
                            <div class="stat-box">
                                <div class="stat-label">Words Written</div>
                                ${yearNumber(c.words)}
                        </div>
                            <div class="stat-box">
                                <div class="stat-label">Kudos Received</div>
                                ${yearNumber(c.kudos)}
                    </div>
                            <div class="stat-box">
                                <div class="stat-label">Inbox Comments</div>
                                ${yearNumber(c.comments)}
                            </div>
                        </div>
                        
                        <div class="subsection-label">${yearIcon('trophy', '#990000')}Popular Works (Lifetime)</div>
                        ${topWorks.length > 0 ? topWorks.map(w => `
                            <div class="list-item">
                                <a href="${w.url}" class="work-link list-item-title" target="_blank">${escapeHtml(w.title)}</a>
                                <span class="list-item-value">${yearIcon('kudos', '#a92136', 'Kudos')}${w.kudos.toLocaleString()}${yearIcon('comments', '#a92136', 'Comments')}${w.comments.toLocaleString()}</span>
                            </div>
                        `).join('') : '<div class="empty-state">No works yet</div>'}
                        
                        ${topCommenters.length > 0 || topKudosGivers.length > 0 ? `
                        <div class="subsection-label">${yearIcon('readers', '#990000')}Loyal Readers</div>
                        ${(() => {
                            // Combine commenters and kudos givers
                            const allSupporters = new Map();
                            // Add top commenters, look up their kudos from the FULL kudosGivers data
                            topCommenters.forEach(([name, count]) => {
                                const kudosCount = (c.kudosGivers && c.kudosGivers[name]) ? c.kudosGivers[name] : 0;
                                allSupporters.set(name, { comments: count, kudos: kudosCount });
                            });
                            // Add top kudos givers who aren't already in the list
                            topKudosGivers.forEach(([name, count]) => {
                                if (!allSupporters.has(name)) {
                                    const commentCount = (c.commenters && c.commenters[name]) ? c.commenters[name] : 0;
                                    allSupporters.set(name, { comments: commentCount, kudos: count });
                                }
                            });
                            // Sort by comments descending, then by kudos
                            const sorted = Array.from(allSupporters.entries())
                                .sort((a, b) => b[1].comments - a[1].comments || b[1].kudos - a[1].kudos)
                                .slice(0, 3);
                            return sorted.map(([name, stats]) => `
                                <div class="list-item">
                                    <span class="list-item-title">${escapeHtml(name)}</span>
                                    <span class="list-item-value">${yearIcon('comments', '#a92136', 'Comments')}${stats.comments.toLocaleString()}${yearIcon('kudos', '#a92136', 'Kudos')}${stats.kudos.toLocaleString()}</span>
                                </div>
                            `).join('');
                        })()}
                        ` : ''}
                        
                        <div class="subsection-label">${yearIcon('circles', '#990000')}Top Fandoms</div>
                        ${renderTopItems(c.fandoms, 3, v => formatWords(v) + ' words')}
                        
                        <div class="subsection-label">${yearIcon('heart', '#990000')}Top Relationships</div>
                        ${renderTopItems(c.relationships, 3, v => formatWords(v) + ' words')}
                        
                        <div class="subsection-label">${yearIcon('tag', '#990000')}Top Tags</div>
                        <div class="year-tags">${renderTopItems(c.tags, 5)}</div>
                    </div>
                    ` : ''}
                    
                    ${hasReaderData ? `
                    <div class="section-card reader">
                        ${yearHeading(`📖 ${year} Reader Journey`, username)}
                        
                        <div class="stats-grid">
                            <div class="stat-box">
                                <div class="stat-label">Fics Read</div>
                                ${yearNumber(r.fics)}
                            </div>
                            <div class="stat-box">
                                <div class="stat-label">Words Read</div>
                                ${yearNumber(r.words)}
                            </div>
                            <div class="stat-box">
                                <div class="stat-label">"Yes, Continue" Clicks</div>
                                ${yearNumber(r.matureClicks)}
                            </div>
                            <div class="stat-box">
                                <div class="stat-label">Total Visits</div>
                                ${yearNumber(Object.values(r.workVisits).reduce((sum, w) => sum + w.visits, 0))}
                            </div>
                        </div>
                        
                        <div class="subsection-label">${yearIcon('circles', '#15796e')}Top Fandoms</div>
                        ${renderTopItems(r.fandoms, 3)}
                        
                        <div class="subsection-label">${yearIcon('heart', '#15796e')}Top Relationships</div>
                        ${renderTopItems(r.relationships, 3)}
                        
                        <div class="subsection-label">${yearIcon('book', '#15796e')}Most Revisited Works</div>
                        ${topRevisited.length > 0 ? topRevisited.map(data => `
                            <div class="list-item">
                                <a href="${data.url}" class="work-link list-item-title" target="_blank">${escapeHtml(data.title)}</a>
                                <span class="list-item-value">${data.visits} visits</span>
                            </div>
                        `).join('') : '<div class="empty-state">No works visited</div>'}
                        
                        <div class="subsection-label">${yearIcon('tag', '#15796e')}Top Tropes</div>
                        <div class="year-tags">${renderTopItems(r.tags, 5)}</div>
                    </div>
                    ` : ''}
                    
                    ${!hasCreatorData && !hasReaderData ? `
                    <div class="section-card">
                        <div class="empty-state" style="text-align:center;padding:20px;">No activity recorded for ${year}</div>
                    </div>
                    ` : ''}
                </div>
            `;
        }).join('');
        
        document.getElementById('year-content').innerHTML = contentHtml;
        
        // Set up tab switching for both year tabs and annual report banner
        const allClickableTabs = document.querySelectorAll('.year-tab, .annual-report-tab');
        allClickableTabs.forEach(tab => {
            tab.addEventListener('click', () => {
                // Remove active from all tabs (both year tabs and annual report)
                document.querySelectorAll('.year-tab, .annual-report-tab').forEach(t => t.classList.remove('active'));
                
                // Hide all views (both classList and style.display)
                document.querySelectorAll('.year-view, .annual-report-view, .report-confirm-view').forEach(v => {
                    v.classList.remove('active');
                    v.style.display = 'none';
                });
                
                tab.classList.add('active');
                
                // Handle both regular year views and annual report view
                const targetYear = tab.dataset.year;
                wrapper.classList.toggle('year-selected', !targetYear.startsWith('annual-'));
                const header = document.getElementById('journey-header');
                
                // If clicking annual report tab
                if (targetYear.startsWith('annual-')) {
                    // If already confirmed, go directly to report
                    if (hasConfirmedAnnualReport) {
                        const annualView = document.querySelector('.annual-report-view');
                        if (annualView) {
                            annualView.classList.add('active');
                            annualView.style.display = 'block';
                        }
                        header?.classList.remove('hidden');
                        // Re-initialize carousel
                        setTimeout(() => initCarouselSwipe(), 100);
                    } else {
                        // Show confirmation first
                        const confirmView = document.querySelector(`.report-confirm-view[data-year="confirm-${CONFIG.REPORT_YEAR}"]`);
                        if (confirmView) {
                            confirmView.classList.add('active');
                            confirmView.style.display = 'block';
                            header?.classList.add('hidden');
                        }
                    }
                } else {
                    // Regular year tab - show year view and header
                    const targetView = document.querySelector(`.year-view[data-year="${targetYear}"]`);
                    if (targetView) {
                        targetView.classList.add('active');
                        targetView.style.display = 'block';
                    }
                    header?.classList.remove('hidden');
                }
            });
        });
        
        // Set up confirmation buttons
        const yesBtn = document.getElementById('confirm-yes-btn');
        const noBtn = document.getElementById('confirm-no-btn');
        const header = document.getElementById('journey-header');
        
        // Initially hide header if confirmation is shown
        if (hasAnnualReport && header) {
            header.classList.add('hidden');
        }
        
        if (yesBtn) {
            yesBtn.addEventListener('click', event => {
                // Mark as confirmed so it won't show again
                hasConfirmedAnnualReport = true;
                
                // Hide confirmation view completely
                const confirmView = document.querySelector('.report-confirm-view');
                if (confirmView) {
                    confirmView.classList.remove('active');
                    confirmView.style.display = 'none';
                }
                
                // Show annual report view
                const annualReportView = document.querySelector('.annual-report-view');
                if (annualReportView) {
                    annualReportView.classList.add('active');
                    annualReportView.style.display = 'block';
                }
                
                // Show header
                header?.classList.remove('hidden');
                
                // Initialize carousel swipe
                initCarouselSwipe(event.isTrusted);
            });
        }
        
        if (noBtn) {
            noBtn.addEventListener('click', () => {
                // Close the overlay (same as close button)
                const overlay = document.getElementById('journey-overlay');
                if (overlay) {
                    overlay.style.display = 'none';
                }
            });
        }
    }

    // ==================== EXPORT UTILITIES ====================
    
    /**
     * Export configuration
     */
    const EXPORT_CONFIG = {
        scale: 2,              // Image quality multiplier for annual report
        format: 'png',         // 'png' or 'jpeg'
        quality: 0.95,         // JPEG quality (0-1)
        watermark: true,       // Add username watermark
        cdnUrl: 'https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js',
        // Annual Report fixed dimensions - 1242px × 1660px output
        annualReport: {
            width: 621,        // 621px × 2 scale = 1242px output
            height: 830,       // 830px × 2 scale = 1660px output
        },
        // Year View - higher scale for sharper export
        yearView: {
            scale: 3,          // Higher scale for sharper year view export
            width: 540,        // 540px width
            }
    };
        
    /**
     * Load html2canvas library dynamically
     */
    async function loadHtml2Canvas() {
        if (window.html2canvas) return window.html2canvas;
        
        debugLog('Loading html2canvas from CDN...');
        return new Promise((resolve, reject) => {
                        const script = document.createElement('script');
            script.src = EXPORT_CONFIG.cdnUrl;
            script.onload = () => {
                debugLog('html2canvas loaded successfully');
                resolve(window.html2canvas);
            };
            script.onerror = () => reject(new Error('Failed to load html2canvas'));
                        document.head.appendChild(script);
                    });
                }
                
    // Snapshot the selection before loading fonts or html2canvas. A reader-only
    // report also uses page 1, so the dot number alone cannot identify the card.
    function beginExport(button) {
        if (button.disabled) return null;
        const wrapper = document.getElementById('journey-wrapper');
        const view = wrapper.querySelector('.annual-report-view.active, .year-view.active');
        if (!view) {
            alert('Open a report before exporting.');
            return null;
        }
        const annual = view.classList.contains('annual-report-view');
        const element = annual ? view.querySelector('.annual-report-container') : view;
        const year = view.dataset.year.replace(/^annual-/, '');
        const page = view.querySelector('.page-dot.active')?.dataset.page || '1';
        const card = annual && view.querySelector(`.report-page[data-page="${page}"] .report-section`);
        if (!element || (annual && !card)) {
            alert('Open a report before exporting.');
            return null;
        }
        const kind = annual ? (card.classList.contains('creator') ? 'Creator' : 'Reader') : 'Summary';

        // Capture events for browsers without inert, including older Safari.
        const events = ['click', 'touchstart', 'touchmove', 'touchend', 'mousedown', 'keydown'];
        const block = event => {
            event.stopPropagation();
            if (event.cancelable) event.preventDefault();
        };
        for (const event of events) wrapper.addEventListener(event, block, { capture: true, passive: false });
        wrapper.setAttribute('aria-busy', 'true');
        wrapper.setAttribute('inert', '');
        button.disabled = true;
        let timer;
        let finished = false;
        const deadline = new Promise((_, reject) => {
            timer = setTimeout(() => {
                const error = new Error('Export timed out. Retry or save a screenshot.');
                error.name = 'ExportTimeout';
                reject(error);
            }, CONFIG.EXPORT_TIMEOUT);
        });
        return {
            wait: operation => Promise.race([operation, deadline]),
            element, year, page, type: annual ? 'annual-report' : 'year-view',
            basename: `AO3-Journey-${year}-${kind}`,
            finish() {
                if (finished) return;
                finished = true;
                clearTimeout(timer);
                for (const event of events) wrapper.removeEventListener(event, block, true);
                wrapper.removeAttribute('inert');
                wrapper.removeAttribute('aria-busy');
                button.disabled = false;
            }
        };
    }

    /**
     * Add watermark to canvas
     */
    function addWatermark(canvas, username) {
        if (!EXPORT_CONFIG.watermark) return;
        
        const ctx = canvas.getContext('2d');
        const today = new Date();
        const dateStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
        const watermark = `${username || 'user'}@${dateStr}`;
        
        ctx.save();
        ctx.font = `${24 * EXPORT_CONFIG.scale}px Arial, sans-serif`;
        ctx.fillStyle = 'rgba(111, 65, 15, 0.72)';
        ctx.textAlign = 'right';
        ctx.textBaseline = 'bottom';
        ctx.fillText(watermark, canvas.width - 20 * EXPORT_CONFIG.scale, canvas.height - 15 * EXPORT_CONFIG.scale);
        ctx.restore();
                }
                
    /**
     * Download canvas as image file
     */
    async function downloadCanvas(canvas, filename, target) {
        const mime = EXPORT_CONFIG.format === 'jpeg' ? 'image/jpeg' : 'image/png';
        const blob = await target.wait(new Promise(resolve => canvas.toBlob(resolve, mime, EXPORT_CONFIG.quality)));
        if (!blob) throw new Error('Failed to create image blob');
        const link = document.createElement('a');
        const url = URL.createObjectURL(blob);
        try {
            link.download = filename;
            link.href = url;
            document.body.appendChild(link);
            link.click();
        } finally {
            link.remove();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
        }
    }

    /**
     * Inject export-safe styles into cloned document
     * This is critical because html2canvas clones the DOM and we need to ensure
     * all problematic CSS features are disabled in the clone
     */
    function injectExportStyles(clonedDoc) {
        const styleEl = clonedDoc.createElement('style');
        styleEl.id = 'export-override-styles';
        styleEl.textContent = `
            /* CRITICAL: Completely disable ALL pseudo-elements to prevent createPattern errors */
            *::before, *::after,
            .annual-report-container::after,
            .report-footer::before, 
            .report-footer::after,
            .report-header::before,
            .report-header::after {
                                display: none !important;
                visibility: hidden !important;
                                content: '' !important;
                                background: transparent !important;
                                background-image: none !important;
                background-color: transparent !important;
                                width: 0 !important;
                                height: 0 !important;
                max-width: 0 !important;
                max-height: 0 !important;
                                opacity: 0 !important;
                pointer-events: none !important;
                position: absolute !important;
                z-index: -9999 !important;
                            }
            
            /* Remove all effects that html2canvas can't handle */
                            * {
                                -webkit-backdrop-filter: none !important;
                                backdrop-filter: none !important;
                animation: none !important;
                transition: none !important;
                            }
            
            /* Force solid backgrounds - no gradients */
            #journey-overlay,
            #journey-wrapper,
            #journey-header,
            #journey-content,
            #results-view,
            #year-content {
                                background: ${THEME.paper} !important;
                                background-image: none !important;
                            }
            
                            .annual-report-wrapper {
                                background: ${THEME.paper} !important;
                            }
            
                            .annual-report-container {
                                background: ${THEME.cream} !important;
                                background-image: none !important;
                margin: 0 !important;
                border-radius: 0 !important;
            }
            
            .annual-report-wrapper,
            .annual-report-view {
                padding: 0 !important;
                margin: 0 !important;
                background: ${THEME.cream} !important;
                height: 100% !important;
                min-height: 830px !important;
            }
            
            /* Fix text layout consistency for export */
            .report-text {
                word-break: normal !important;
                overflow-wrap: break-word !important;
                white-space: normal !important;
                line-height: 1.8 !important;
                font-family: 'Noto Serif SC', 'KaiTi', 'STKaiti', serif !important;
                text-rendering: geometricPrecision !important;
                -webkit-font-smoothing: antialiased !important;
                            }
            
            .report-text .report-highlight,
            .report-text .report-number {
                display: inline !important;
                text-rendering: geometricPrecision !important;
            }
            
            /* Prefer wrapping at word boundaries in titles. */
            .report-text .report-highlight.coral {
                word-break: normal !important;
            }
            
            .report-section {
                width: 100% !important;
                box-sizing: border-box !important;
            }
            
            .report-carousel-track {
                display: block !important;
                transform: none !important;
            }
            
            .report-carousel {
                overflow: visible !important;
                position: static !important;
            }
            
            /* Hide page indicators and swipe hint during export */
            .page-indicators,
            .swipe-hint {
                display: none !important;
            }
            
                            .report-section {
                                background: ${THEME.paper} !important;
                                background-image: none !important;
                                opacity: 1 !important;
                            }
            
            .section-card {
                                background: ${THEME.paper} !important;
                                background-image: none !important;
                                opacity: 1 !important;
                box-shadow: 3px 3px 10px rgba(126, 73, 10, 0.08) !important;
            }
            
            .section-card.creator {
                background: ${THEME.peach} !important;
                background-image: none !important;
                border-left: 4px solid ${THEME.orange} !important;
            }
            
            .section-card.reader {
                background: ${THEME.butter} !important;
                background-image: none !important;
                border-left: 4px solid ${THEME.gold} !important;
            }
            
            .stat-box {
                background: ${THEME.paper} !important;
                                background-image: none !important;
                                opacity: 1 !important;
                border: 1px solid ${THEME.line} !important;
            }
            
            .list-item {
                background: transparent !important;
                background-image: none !important;
                opacity: 1 !important;
                border: none !important;
                border-bottom: 1px solid ${THEME.line} !important;
                border-radius: 0 !important;
                margin-bottom: 0 !important;
                padding: 8px 0 !important;
                            }
            
            /* Fix gradient text */
                            .report-year, .report-blessing {
                                background: none !important;
                -webkit-background-clip: unset !important;
                background-clip: unset !important;
                                -webkit-text-fill-color: ${REPORT.red} !important;
                                color: ${REPORT.red} !important;
                            }
            
            /* Solid button backgrounds */
            .years-badge {
                background: ${REPORT.badge} !important;
            }
            
            .year-tab {
                background: ${THEME.paper} !important;
                                background-image: none !important;
                            }
                        
            .year-tab.active {
                background: ${THEME.honey} !important;
                background-image: none !important;
            }
            
            .annual-report-tab {
                background: ${REPORT.red} !important;
                background-image: none !important;
                box-shadow: none !important;
                            }
                        
            #floating-journey-btn,
            #close-journey,
            #export-journey,
            #journey-header-buttons,
            #journey-title {
                display: none !important;
            }
            
            /* Hide inactive views */
            .year-view:not(.active),
            .annual-report-view:not(.active),
            .report-confirm-view {
                display: none !important;
                height: 0 !important;
                            }
                        
            /* Ensure active content is visible with solid backgrounds */
            .year-view.active {
                display: block !important;
                visibility: visible !important;
                opacity: 1 !important;
                                background: ${THEME.paper} !important;
                background-image: none !important;
            }
            
            .annual-report-view.active {
                display: block !important;
                visibility: visible !important;
                                opacity: 1 !important;
                            }
            
            /* LAYERED LAYOUT FOR FIXED 1242x1660 EXPORT */
            /* Container uses flexbox with space-between to push footer to bottom */
            .annual-report-container {
                padding: 40px 12px 30px 12px !important;
                display: flex !important;
                flex-direction: column !important;
                align-items: center !important;
                justify-content: space-between !important;
                height: 830px !important;
                min-height: 830px !important;
                box-sizing: border-box !important;
                position: relative !important;
            }
            
            /* CRITICAL: Only show the active page during export */
            .report-page {
                display: none !important;
            }
            
            /* Layer 2: Content box (centered in middle area) */
            .report-page.export-active {
                display: flex !important;
                flex-direction: column !important;
                align-items: center !important;
                justify-content: flex-start !important;
                width: 100% !important;
                            }
            
            /* Layer 1: Header (at top) */
            .report-header {
                flex-shrink: 0 !important;
                margin-bottom: 0 !important;
                text-align: center !important;
            }
            
            /* Carousel takes flexible space in middle */
            .report-carousel {
                flex: 1 !important;
                display: flex !important;
                flex-direction: column !important;
                justify-content: center !important;
                position: static !important;
                overflow: visible !important;
            }
            
            .report-year {
                font-size: 52px !important;
                margin-bottom: 3px !important;
            }
            
            .report-subtitle {
                font-size: 22px !important;
                margin-bottom: 15px !important;
            }
            
            .report-user-info {
                font-size: 17px !important;
                margin-bottom: 8px !important;
                            }
            
                            .years-badge {
                font-size: 18px !important;
                padding: 6px 14px !important;
                margin-bottom: 0 !important;
                text-align: center !important;
            }
            
            .report-section {
                padding: 14px 12px !important;
                margin-bottom: 0 !important;
            }
            
            .page-label {
                font-size: 22px !important;
                margin-bottom: 15px !important;
            }
            
            .report-text {
                font-size: 16px !important;
                line-height: 1.5 !important;
                margin-bottom: 10px !important;
            }
            
            .report-divider {
                display: block !important;
                visibility: visible !important;
                height: 2px !important;
                min-height: 2px !important;
                margin: 12px 0 !important;
                background: linear-gradient(90deg, transparent, ${REPORT.rule}, transparent) !important;
                background-color: transparent !important;
                border: none !important;
                opacity: 1 !important;
            }
            
            .report-highlight {
                font-size: 1.15em !important;
            }
            
            .report-number {
                font-size: 1.2em !important;
            }
            
            /* Layer 3: Footer (at bottom via flexbox - direct child of container) */
            .annual-report-container > .report-footer {
                display: block !important;
                flex-shrink: 0 !important;
                width: 100% !important;
                padding: 0 !important;
                margin: 0 !important;
                text-align: center !important;
            }
            
            .report-quote {
                font-size: 17px !important;
                margin-bottom: 6px !important;
            }
            
            .report-blessing {
                font-size: 22px !important;
            }
            
            .report-decoration {
                font-size: 16px !important;
                color: #b48327 !important;
                margin-bottom: 6px !important;
                margin-top: 0 !important;
                letter-spacing: 8px !important;
                display: block !important;
                visibility: visible !important;
            }
            
            .report-decoration-end {
                font-size: 20px !important;
                margin-top: 8px !important;
                opacity: 0.8 !important;
                display: block !important;
                visibility: visible !important;
            }
            
            .report-closing {
                font-size: 16px !important;
                margin-top: 8px !important;
                        }
                        
            /* Ensure footer, blessing, and decorations are visible */
            .report-footer, .report-blessing, .report-decoration, .report-decoration-end {
                display: block !important;
                visibility: visible !important;
            }
        `;
        clonedDoc.head.appendChild(styleEl);
    }
    
    /**
     * Prepare the image in the html2canvas clone, leaving the live view in place.
     */
    async function exportJourney(exportBtn) {
        const target = beginExport(exportBtn);
        if (!target) return;
        try {
            await target.wait(loadHtml2Canvas());
            debugLog('Export target:', target.type, target.element);
            
            // Ensure fonts are loaded before capturing
            if (document.fonts && document.fonts.ready) {
                await target.wait(document.fonts.ready);
            }
            
            const isAnnualReport = target.type === 'annual-report';
            const { width, height } = isAnnualReport
                ? EXPORT_CONFIG.annualReport : EXPORT_CONFIG.yearView;

            // Capture with html2canvas (cream for annual report, ivory for others)
            const bgColor = isAnnualReport ? THEME.cream : THEME.paper;
            const exportScale = isAnnualReport ? EXPORT_CONFIG.scale : (EXPORT_CONFIG.yearView.scale || 3);
            const canvas = await target.wait(window.html2canvas(target.element, {
                backgroundColor: bgColor,
                scale: exportScale, // Higher scale for year view for sharper export
                width: width,
                useCORS: true,
                allowTaint: true,
                logging: CONFIG.DEBUG_MODE,
                imageTimeout: 15000,
                // Ignore problematic elements entirely
                ignoreElements: (element) => {
                    // Ignore the floating button
                    if (element.id === 'floating-journey-btn') return true;
                    // Ignore any element with data-html2canvas-ignore
                    if (element.hasAttribute('data-html2canvas-ignore')) return true;
                    return false;
                },
                onclone: (clonedDoc, clonedTarget) => {
                    if (!isAnnualReport) {
                        prepareYearExport(clonedDoc, clonedTarget, width);
                        return;
                    }
                    // CRITICAL: Inject export-safe styles into the cloned document
                    injectExportStyles(clonedDoc);
                        
                    // Reset only the cloned scroll position, never the visible report.
                    clonedDoc.getElementById('journey-overlay').scrollTop = 0;
                    clonedDoc.getElementById('journey-wrapper').classList.add('export-mode');
                        
                    const currentPageNum = target.page;

                    // Mark the current page as export-active in cloned doc
                    const clonedPages = clonedDoc.querySelectorAll('.report-page');
                    clonedPages.forEach(page => {
                        if (page.dataset.page === currentPageNum) {
                            page.classList.add('export-active');
                        }
                    });
                    // Fallback: if no pages marked, mark the first one
                    if (clonedDoc.querySelectorAll('.report-page.export-active').length === 0 && clonedPages.length > 0) {
                        clonedPages[0].classList.add('export-active');
                        }
                        
                    // AGGRESSIVE CLEANUP: Remove ALL gradient backgrounds
                    // This prevents the createPattern error from ANY element
                        clonedDoc.querySelectorAll('*').forEach(el => {
                        const computed = window.getComputedStyle(el);
                        const bgImage = computed.backgroundImage;
                        
                        // Remove any background with gradients
                        if (bgImage && bgImage !== 'none' && 
                            (bgImage.includes('gradient') || bgImage.includes('radial'))) {
                            el.style.backgroundImage = 'none';
                        }
                        
                        // Remove backdrop-filter
                        if (computed.backdropFilter !== 'none') {
                                el.style.backdropFilter = 'none';
                                el.style.webkitBackdropFilter = 'none';
                        }
                        });
                        
                    // Force remove background-image from annual-report-container
                    // This is the main culprit causing createPattern errors
                    const container = clonedDoc.querySelector('.annual-report-container');
                    if (container) {
                        container.style.cssText += `background: ${THEME.cream} !important; background-image: none !important;`;
                    }
                        
                    // Also fix the report sections
                    clonedDoc.querySelectorAll('.report-section').forEach(el => {
                            el.style.background = THEME.paper;
                            el.style.backgroundImage = 'none';
                        el.style.backdropFilter = 'none';
                            el.style.opacity = '1';
                        });
                    
                    // Ensure active views are visible with proper dimensions
                    clonedDoc.querySelectorAll('.annual-report-view.active').forEach(el => {
                        el.style.display = 'block';
                        el.style.visibility = 'visible';
                            el.style.opacity = '1';
                        el.style.minHeight = '100px';
                        });
                        
                    // Prepare the three vertical regions of the exported report.
                    const annualContainer = clonedDoc.querySelector('.annual-report-container');
                    if (annualContainer) {
                        // Set container to use flexbox with space-between
                        annualContainer.style.cssText = `
                            display: flex !important;
                            flex-direction: column !important;
                            justify-content: space-between !important;
                            align-items: center !important;
                            height: ${height}px !important;
                            min-height: ${height}px !important;
                            padding: 40px 12px 30px 12px !important;
                            box-sizing: border-box !important;
                            background: ${THEME.cream} !important;
                            background-image: none !important;
                            position: relative !important;
                        `;
                        
                        // Wrap header and content in a flex-grow section
                        const header = clonedDoc.querySelector('.report-header');
                        const carousel = clonedDoc.querySelector('.report-carousel');
                        if (header && carousel) {
                            header.style.flexShrink = '0';
                            carousel.style.cssText = `
                                flex: 1 !important;
                                display: flex !important;
                                flex-direction: column !important;
                                justify-content: center !important;
                                position: static !important;
                                overflow: visible !important;
                            `;
                        }
                    }
                    
                    // Ensure dividers are visible with gradient
                    clonedDoc.querySelectorAll('.report-divider').forEach(el => {
                        el.style.cssText = `
                            display: block !important;
                            visibility: visible !important;
                            height: 2px !important;
                            min-height: 2px !important;
                            margin: 12px 0 !important;
                            background: linear-gradient(90deg, transparent, ${REPORT.rule}, transparent) !important;
                            opacity: 1 !important;
                        `;
                    });
                    
                    // Remove position:relative from carousel to prevent stacking context issues
                    clonedDoc.querySelectorAll('.report-carousel').forEach(el => {
                        el.style.position = 'static';
                    });
                
                    fitAnnualExport(clonedDoc);
                    debugLog('Cloned document prepared for export');
                }
            }));
            
            if (!canvas || canvas.width === 0 || canvas.height === 0) {
                throw new Error('Canvas is empty - capture failed');
            }
            
            debugLog('Canvas created:', canvas.width, 'x', canvas.height);
            
            // Add watermark
            addWatermark(canvas, getLoggedInUsername());
                
            const ext = EXPORT_CONFIG.format === 'jpeg' ? 'jpg' : 'png';
            await downloadCanvas(canvas, target.basename + '.' + ext, target);
        } catch (err) {
            if (err.name === 'ExportTimeout') {
                const status = document.getElementById('journey-sync');
                if (status) status.textContent = err.message;
                return;
            }
            console.error('[AO3 Journey] Export failed:', err);
            alert('Export failed: ' + err.message);
        } finally {
            target.finish();
        }
    }

    // Work only in the export clone. Both PNGs must reserve the same footer position.
    function fitAnnualExport(doc) {
        const root = doc.querySelector('.annual-report-container');
        const active = root?.querySelector('.report-page.export-active');
        if (!active) return;

        const { width, height } = EXPORT_CONFIG.annualReport;
        const set = (el, key, value) => el.style.setProperty(key, value, 'important');
        root.style.cssText += `
            width: ${width}px !important; min-width: ${width}px !important;
            max-width: ${width}px !important; height: auto !important;
            min-height: ${height}px !important; flex: none !important;
            padding: 32px 12px 22px !important; justify-content: space-between !important;
        `;
        const header = root.querySelector('.report-header');
        const footer = root.querySelector('.report-footer');
        const carousel = root.querySelector('.report-carousel');
        set(header, 'margin', '0');
        set(header.querySelector('.years-badge'), 'margin-bottom', '0');
        root.appendChild(footer);
        for (const el of [carousel, footer]) {
            set(el, 'margin', '0');
            set(el, 'width', '100%');
            set(el, 'box-sizing', 'border-box');
            set(el, 'flex', 'none');
        }

        function measure(page, startSize) {
            const card = page.querySelector('.report-section');
            set(page, 'display', 'flex');
            set(page, 'flex-direction', 'column');
            for (const el of [page, card]) {
                set(el, 'width', '100%');
                set(el, 'box-sizing', 'border-box');
                set(el, 'flex', 'none');
            }
            set(page, 'padding', '0 10px');
            set(page.querySelector('.page-label'), 'margin', '12px 0 10px');
            set(card, 'margin', '0 0 12px');
            set(card, 'padding', '14px 16px');
            const rows = card.querySelectorAll('.report-text');
            const dividers = card.querySelectorAll('.report-divider');
            for (const row of rows) {
                set(row, 'word-break', 'normal');
                set(row, 'overflow-wrap', 'anywhere');
                set(row, 'box-sizing', 'border-box');
                if (row === card.lastElementChild) {
                    set(row, 'text-align', 'center');
                }
            }

            for (let size = startSize; size >= 15; size -= 0.5) {
                const gap = size - 11;
                for (const row of rows) {
                    set(row, 'font-size', size + 'px');
                    set(row, 'line-height', size >= 17.5 ? '1.55' : '1.45');
                    set(row, 'margin-bottom', row === card.lastElementChild ? '0' : gap + 'px');
                }
                for (const line of dividers) set(line, 'margin', gap + 'px 0');
                const required = Math.ceil(root.getBoundingClientRect().height);
                if (required <= height || size === 15) return required;
            }
        }

        // Only an unusually long card needs extra height. Measure the other
        // page once at the minimum font size, then fit the selected page as usual.
        let sharedHeight = height;
        set(active, 'display', 'none');
        for (const other of carousel.querySelectorAll('.report-page:not(.export-active)')) {
            sharedHeight = Math.max(sharedHeight, measure(other, 15));
            set(other, 'display', 'none');
        }
        sharedHeight = Math.max(sharedHeight, measure(active, 19));
        set(root, 'min-height', sharedHeight + 'px');
    }

    // Let html2canvas derive the height from the final layout in its iframe.
    function prepareYearExport(clonedDoc, view, width) {
        clonedDoc.body.textContent = '';
        clonedDoc.body.appendChild(view);
        view.classList.add('year-export');
        view.style.width = width + 'px';
        view.style.fontFamily = "'Segoe UI', system-ui, sans-serif";
        view.style.color = THEME.ink;
    }

    // ==================== UI CREATION ====================

    function createUI() {
        // Multiple installed editions share one launcher and one set of IDs.
        if (document.getElementById('journey-overlay') || document.getElementById('floating-journey-btn')) return;
        // Add styles
        const styleEl = document.createElement('style');
        styleEl.textContent = styles;
        document.head.appendChild(styleEl);
        
        // Create floating button
        const fab = document.createElement('button');
        fab.setAttribute('translate', 'no');
        fab.classList.add('notranslate');
        fab.id = 'floating-journey-btn';
        fab.textContent = '📖 My AO3 Journey';
        document.body.appendChild(fab);
        
        // Create overlay
        const overlay = document.createElement('div');
        overlay.setAttribute('translate', 'no');
        overlay.classList.add('notranslate');
        overlay.id = 'journey-overlay';
        overlay.innerHTML = `
            <div id="journey-wrapper">
                <div id="journey-header">
                    <div id="journey-title-container">
                        <img src="https://archiveofourown.org/images/ao3_logos/logo_42.png" alt="AO3" id="ao3-header-logo">
                        <h2 id="journey-title">AO3 Journey</h2>
                    </div>
                    <div id="journey-header-buttons">
                        <button id="refresh-journey" title="Check for new activity">🔄 Refresh</button>
                        <button id="export-journey">📷 Export</button>
                        <button id="close-journey">✕ Close</button>
                    </div>
                    <div><span id="journey-sync" role="status"></span><span id="journey-sync-step"></span> <button type="button" id="journey-recheck" hidden>Full check</button> <button type="button" id="journey-anonymous-mode" hidden>Anonymous works</button></div>
                    <div id="journey-notes" role="status"></div>
                    <div id="annual-report-banner"></div>
                    <div id="year-tabs"></div>
                </div>
                
                <div id="journey-content">
                    <div id="progress-view">
                        <div id="progress-title">Creating your AO3 Annual Report<span class="dots"></span></div>
                        <div id="progress-status">Initializing...</div>
                        <div id="progress-bar-container">
                            <div id="progress-bar"></div>
                        </div>
                        <div id="progress-detail"></div>
                    </div>
                    
                    <div id="results-view">
                        <div id="year-content"></div>
                    </div>
                </div>
            </div>
        `;
        document.body.appendChild(overlay);

        // Translators may replace the launcher or insert a stale copy of the
        // report. Restore the original with its event handlers before opening.
        function showJourney() {
            for (const copy of document.querySelectorAll('#journey-overlay')) {
                if (copy !== overlay && copy.querySelector('#journey-wrapper')) copy.remove();
            }
            if (!overlay.isConnected) document.body.appendChild(overlay);
            overlay.style.visibility = 'visible';
            overlay.style.display = 'flex';
            startScan();
        }
        
        // Event handlers
        document.addEventListener('click', event => {
            if (event.target.closest?.('#floating-journey-btn')) showJourney();
        });

        document.getElementById('close-journey').addEventListener('click', () => {
            overlay.style.display = 'none';
        });
        
        // Handle export button click
        const exportBtn = document.getElementById('export-journey');
        exportBtn.addEventListener('click', () => exportJourney(exportBtn));
        
        // Refresh uses the same incremental scan as reopening Journey.
        document.getElementById('refresh-journey').addEventListener('click', () => startScan());
        document.getElementById('journey-recheck').addEventListener('click', () => {
            if (!isScanning && confirm('Check every page for changes? This may take a few minutes. Previous years’ reading counts will be kept.')) startScan(true);
        });

    }

    // ==================== INITIALIZATION ====================

    // Wait for DOM to be ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', createUI);
    } else {
    createUI();
    }
})();
