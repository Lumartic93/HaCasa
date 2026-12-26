import { css } from "lit";

// Einheitlicher warmer, dunkler Stil der neuen Startseite für alle Ansichten: Seiten, Räume, Einstellungen, Karten
// und Popups, auf Handy, Tablet und Desktop. Aktiv, solange home.nova nicht ausgeschaltet ist (Host-Attribut [nvc]);
// die Handy-Anordnung (obere Leiste weg, Abstände) hängt zusätzlich an [nv], beides gesetzt in panel.js.
export const novaTheme = css`
  :host([nvc]){
    --sel:#c4ac88;--sel-fg:#1b1612;--line:rgba(255,255,255,.07);--line-on:rgba(196,172,136,.42);--accent:#c4ac88;
    --card:rgba(33,28,24,.9);--card-on:rgba(196,172,136,.26);--fg-2:#b5ab9f;--fg-3:#877d72;--r:22px;--r-sm:16px;
    --tan:#a58f6f;--tan2:#c4ac88;--nc:rgba(31,27,24,.86);--nc2:#29241f;--nl:rgba(255,255,255,.07);--t2:#a89e93;--t3:#978d82;--tanbg:rgba(196,172,136,.14);
    background:#131110;
  }
  /* backgrounds: pages and rooms without a photo get the warm dark surface; photos keep their warm wash */
  :host([nvc]) .bg.plain,:host([nvc]) .bg.grad{background:radial-gradient(130% 55% at 100% 0%,rgba(196,172,136,.17),transparent 58%),radial-gradient(120% 50% at 0% 100%,rgba(140,95,60,.14),transparent 62%),#131110!important;animation:none}
  :host([nvc]) .bg.plain::after,:host([nvc]) .bg.grad::after{display:none}
  :host([nvc]) .card{backdrop-filter:none;-webkit-backdrop-filter:none;box-shadow:0 10px 26px rgba(0,0,0,.28)}
  /* page header and sections: sentence case like the home page */
  :host([nvc]) .peb{font-size:13px;font-weight:500;letter-spacing:0;text-transform:none;color:var(--fg-3)}
  :host([nvc]) .sec h3,:host([nvc]) .sblk h3,:host([nvc]) .chart h3{font-size:16px;font-weight:600;letter-spacing:0;text-transform:none;opacity:1;color:#fff}
  :host([nvc]) .sec h3{margin:0 4px 12px}
  :host([nvc]) .sblk{background:var(--card);border-color:var(--line);border-radius:22px;box-shadow:none;backdrop-filter:none;-webkit-backdrop-filter:none}
  :host([nvc]) .chart{border-radius:22px}
  :host([nvc]) .kpi{background:var(--card);border-color:var(--line);box-shadow:none}
  :host([nvc]) .kpi.on{background:var(--card-on);border-color:var(--line-on)}
  :host([nvc]) .hab{text-transform:none;letter-spacing:.1px;font-size:12.5px;font-weight:600;background:rgba(31,27,24,.86);border-color:var(--line)}
  :host([nvc]) .hab ha-icon{color:#c4ac88}
  :host([nvc]) .settings .pcard{border:1px solid var(--line);border-radius:22px;backdrop-filter:none;-webkit-backdrop-filter:none}
  :host([nvc]) .settings .actions button{text-transform:none;letter-spacing:.1px;font-size:13px;font-weight:600;background:rgba(31,27,24,.86);border:1px solid var(--line)}
  :host([nvc]) .settings .actions button.primary{background:var(--sel);color:var(--sel-fg);border-color:transparent}
  :host([nvc]) .hbars i.now{background:#c4ac88}
  :host([nvc]) .settings .pcard h2{font-size:16px;font-weight:600;letter-spacing:0;text-transform:none}
  /* room pages: header in the home page's tone */
  :host([nvc]) .title .temp{font-size:13px;font-weight:500;letter-spacing:0;text-transform:none;color:var(--fg-2)}
  :host([nvc]) .ticker{letter-spacing:0;text-transform:none;font-weight:500;font-size:13px}
  /* chips, segments and pill buttons */
  :host([nvc]) .chips button,:host([nvc]) .seg button{text-transform:none;letter-spacing:.1px;font-size:12.5px;font-weight:600}
  :host([nvc]) .seg{background:rgba(31,27,24,.86);border-color:var(--line)}
  /* popups: solid warm sheet, sentence-case labels, tan for what is selected */
  :host([nvc]) .overlay{background:rgba(12,10,9,.62)}
  :host([nvc]) .popup{background:#1c1815;border:1px solid rgba(255,255,255,.07);border-radius:28px;box-shadow:0 24px 60px rgba(0,0,0,.5);backdrop-filter:none;-webkit-backdrop-filter:none}
  :host([nvc]) .popup h2{font-size:13px;font-weight:600;letter-spacing:.1px;text-transform:none;opacity:1;color:#c4ac88}
  :host([nvc]) .popup h2 .hb button,:host([nvc]) .popup h2 button.back{background:rgba(255,255,255,.06);border-color:var(--line)}
  :host([nvc]) .popup .big{font-size:30px;letter-spacing:-.8px}
  :host([nvc]) .popup .sub{color:var(--fg-2);opacity:1}
  :host([nvc]) .popup li,:host([nvc]) .popup .act,:host([nvc]) .popup .form .f,:host([nvc]) .popup .pages a{background:rgba(255,255,255,.04);border-color:var(--line);border-radius:16px}
  :host([nvc]) .popup li.on{background:rgba(196,172,136,.15);border-color:rgba(196,172,136,.32)}
  :host([nvc]) .popup li .st{font-size:12.5px;font-weight:600;letter-spacing:0;text-transform:none;color:var(--fg-2);opacity:1}
  :host([nvc]) .popup li.on .st{color:#c4ac88}
  :host([nvc]) .popup .modes button,:host([nvc]) .popup .therm button,:host([nvc]) .popup .chips button{background:rgba(255,255,255,.05);border-color:var(--line);text-transform:none;letter-spacing:.1px}
  :host([nvc]) .popup .modes button{font-size:13px;font-weight:600;padding:12px 0}
  :host([nvc]) .popup .therm button{border-radius:16px}
  :host([nvc]) .popup .modes button.on,:host([nvc]) .popup .chips button.on{background:var(--sel);color:var(--sel-fg);border-color:transparent}
  :host([nvc]) input[type=range]:not(.hue):not(.ct){background:rgba(255,255,255,.14)}
  :host([nvc]) input[type=range]::-webkit-slider-thumb{background:#c4ac88;box-shadow:0 0 0 4px rgba(196,172,136,.22)}
  :host([nvc]) input[type=range]::-moz-range-thumb{background:#c4ac88}
  :host([nvc]) input[type=range].hue::-webkit-slider-thumb,:host([nvc]) input[type=range].ct::-webkit-slider-thumb{background:#fff}
  :host([nvc]) .pmenu{background:#1c1815;border-color:rgba(255,255,255,.07);border-radius:22px}
  :host([nvc]) .toast.info{background:#2a241f;border-color:rgba(255,255,255,.08)}
  /* photos keep their light, under a warm wash */
  :host([nvc]) .bg:not(.plain):not(.grad)::after{background:linear-gradient(to bottom,rgba(19,17,16,.5) 0%,rgba(19,17,16,.55) 45%,rgba(19,17,16,.82) 100%)}
  /* cards: corner labels and footers in normal case, tan accents instead of white */
  :host([nvc]) .card .c{text-transform:none;letter-spacing:.1px;font-weight:600;color:var(--tan2)}
  :host([nvc]) .card .lbl{text-transform:none;letter-spacing:.1px}
  :host([nvc]) .vslider i,:host([nvc]) .card .lbl.track i::after,:host([nvc]) .card.media .prog i{background:linear-gradient(0deg,var(--tan),var(--tan2))}
  :host([nvc]) .card.climate .rail b{background:#c4ac88;color:#1b1612}
  :host([nvc]) .card .slider b{background:#c4ac88}
  :host([nvc]) .pill{background:rgba(31,27,24,.72);border-color:var(--line);box-shadow:0 10px 30px rgba(0,0,0,.25)}
  :host([nvc]) .title .temp,:host([nvc]) .popup .pv .ey{letter-spacing:0;text-transform:none}
  :host([nvc]) .kpi .top em,:host([nvc]) .chart .lg,:host([nvc]) .chart .legend{text-transform:none;letter-spacing:.1px;color:var(--tan2)}
  :host([nvc]) .banner{text-transform:none;letter-spacing:.1px}
  @media (max-width:900px){
    :host([nv]){
      --navb:calc(var(--safe-area-inset-top, env(safe-area-inset-top, 0px)) + 4px);
      --scrollmask:linear-gradient(to bottom,#000 calc(100% - var(--botb) - 30px),transparent calc(100% - var(--botb)));
    }
    :host([nv]) .page,:host([nv]) .settings{padding-top:calc(26px + var(--safe-area-inset-top, env(safe-area-inset-top, 0px)))}
    :host([nv]) .phead h1{font-size:34px;letter-spacing:-1px;margin-top:4px}
    :host([nv]) .sec{margin-top:26px}
    /* Touch-Ziele: unsichtbarer Innenabstand vergrößert die Trefferfläche der Regler, der negative Außenabstand hält das Layout; sichtbar bleibt nur die Spur (content-box).
       Die senkrechten Radien enthalten den Innenabstand, damit die Spur runde Enden behält. */
    :host([nv]) input[type=range]{box-sizing:content-box;padding:12px 0;margin:-6px 0 -12px;border-radius:4px/16px;background-clip:content-box!important;-webkit-tap-highlight-color:transparent;touch-action:pan-y}
    :host([nv]) .popup li .slider input[type=range]{margin:-12px 0}
    :host([nv]) input[type=range].ls{margin:-2px 0 -10px;vertical-align:top}
    :host([nv]) .nr-master input[type=range]{padding:20px 0;margin:-20px 0;border-radius:2px/22px}
    /* Suche: Treffer über die volle Breite, nicht nur über dem Eingabefeld */
    :host([nv]) .bnav .sres{position:absolute;left:0;right:0;bottom:calc(100% + 8px);margin:0;background:rgba(28,24,21,.97);border:1px solid var(--nl)}
    /* Dialoge: Griff zum Herunterwischen, lange Beschriftungen ohne Abschneiden */
    :host([nv]) .popup:not(.wiz)::before{content:"";display:block;width:36px;height:4px;border-radius:2px;background:rgba(255,255,255,.2);margin:-14px auto 10px}
    :host([nv]) .popup .modes button{padding-left:2px;padding-right:2px;font-size:12.5px}
    :host([nv]) .popup .prow{grid-template-columns:auto auto;justify-content:space-between}
    :host([nv]) .popup .prow>b{text-align:right}
    :host([nv]) .card.air .lbl.gauges small{font-size:8.5px;letter-spacing:0;text-transform:none}
    :host([nv]) .nh-h a{padding:14px 6px;margin:-14px -6px -14px auto}
    :host([nv]) .nh-seg button{height:34px}
    :host([nv]) .settings .phead h1{font-size:30px;letter-spacing:-.8px}
    :host([nv]) .title{padding-top:calc(30px + var(--safe-area-inset-top, env(safe-area-inset-top, 0px)))}
    :host([nv]) .title h1{font-size:clamp(34px,9.5vw,46px);letter-spacing:-1.2px;text-shadow:none}
  }
`;
