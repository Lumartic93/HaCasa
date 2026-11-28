import { css } from "lit";

// Phone theme that carries the warm, dark look of the new home page (novahome.js) to every other view: room pages,
// the pages under "More", settings and all popups. Only active on phones while home.nova is not switched off and the
// bottom bar is used (host attribute [nv], set in panel.js); tablets and desktop keep the original look.
export const novaTheme = css`
  @media (max-width:900px){
    :host([nv]){
      --sel:#c4ac88;--sel-fg:#1b1612;--line:rgba(255,255,255,.07);--line-on:rgba(196,172,136,.42);
      --card:rgba(33,28,24,.9);--card-on:rgba(196,172,136,.26);--fg-2:#b5ab9f;--fg-3:#877d72;--r:22px;--r-sm:16px;
      --navb:calc(var(--safe-area-inset-top, env(safe-area-inset-top, 0px)) + 4px);
      --scrollmask:linear-gradient(to bottom,#000 calc(100% - var(--botb) - 30px),transparent calc(100% - var(--botb)));
    }
    /* backgrounds: pages and rooms without a photo get the warm dark surface; photos keep their warm wash */
    :host([nv]) .bg.plain,:host([nv]) .bg.grad{background:radial-gradient(130% 55% at 100% 0%,rgba(196,172,136,.17),transparent 58%),radial-gradient(120% 50% at 0% 100%,rgba(140,95,60,.14),transparent 62%),#131110!important;animation:none}
    :host([nv]) .bg.plain::after,:host([nv]) .bg.grad::after{display:none}
    :host([nv]) .card{backdrop-filter:none;-webkit-backdrop-filter:none;box-shadow:0 10px 26px rgba(0,0,0,.28)}

    /* page header and sections: sentence case like the home page */
    :host([nv]) .page,:host([nv]) .settings{padding-top:calc(26px + var(--safe-area-inset-top, env(safe-area-inset-top, 0px)))}
    :host([nv]) .peb{font-size:13px;font-weight:500;letter-spacing:0;text-transform:none;color:var(--fg-3)}
    :host([nv]) .phead h1{font-size:34px;letter-spacing:-1px;margin-top:4px}
    :host([nv]) .sec h3,:host([nv]) .sblk h3,:host([nv]) .chart h3{font-size:16px;font-weight:600;letter-spacing:0;text-transform:none;opacity:1;color:#fff}
    :host([nv]) .sec{margin-top:26px}
    :host([nv]) .sec h3{margin:0 4px 12px}
    :host([nv]) .sblk{background:var(--card);border-color:var(--line);border-radius:22px;box-shadow:none;backdrop-filter:none;-webkit-backdrop-filter:none}
    :host([nv]) .chart{border-radius:22px}
    :host([nv]) .kpi{background:var(--card);border-color:var(--line);box-shadow:none}
    :host([nv]) .kpi.on{background:var(--card-on);border-color:var(--line-on)}
    :host([nv]) .hab{text-transform:none;letter-spacing:.1px;font-size:12.5px;font-weight:600;background:rgba(31,27,24,.86);border-color:var(--line)}
    :host([nv]) .hab ha-icon{color:#c4ac88}
    :host([nv]) .settings .pcard{border:1px solid var(--line);border-radius:22px;backdrop-filter:none;-webkit-backdrop-filter:none}
    :host([nv]) .settings .actions button{text-transform:none;letter-spacing:.1px;font-size:13px;font-weight:600;background:rgba(31,27,24,.86);border:1px solid var(--line)}
    :host([nv]) .settings .actions button.primary{background:var(--sel);color:var(--sel-fg);border-color:transparent}
    :host([nv]) .settings .phead h1{font-size:30px;letter-spacing:-.8px}
    :host([nv]) .hbars i.now{background:#c4ac88}
    :host([nv]) .settings .pcard h2{font-size:16px;font-weight:600;letter-spacing:0;text-transform:none}

    /* room pages: header in the home page's tone */
    :host([nv]) .title{padding-top:calc(30px + var(--safe-area-inset-top, env(safe-area-inset-top, 0px)))}
    :host([nv]) .title .temp{font-size:13px;font-weight:500;letter-spacing:0;text-transform:none;color:var(--fg-2)}
    :host([nv]) .ticker{letter-spacing:0;text-transform:none;font-weight:500;font-size:13px}
    :host([nv]) .title h1{font-size:clamp(34px,9.5vw,46px);letter-spacing:-1.2px;text-shadow:none}

    /* chips, segments and pill buttons */
    :host([nv]) .chips button,:host([nv]) .seg button{text-transform:none;letter-spacing:.1px;font-size:12.5px;font-weight:600}
    :host([nv]) .seg{background:rgba(31,27,24,.86);border-color:var(--line)}

    /* popups: solid warm sheet, sentence-case labels, tan for what is selected */
    :host([nv]) .overlay{background:rgba(12,10,9,.62)}
    :host([nv]) .popup{background:#1c1815;border:1px solid rgba(255,255,255,.07);border-radius:28px;box-shadow:0 24px 60px rgba(0,0,0,.5);backdrop-filter:none;-webkit-backdrop-filter:none}
    :host([nv]) .popup h2{font-size:13px;font-weight:600;letter-spacing:.1px;text-transform:none;opacity:1;color:#c4ac88}
    :host([nv]) .popup h2 .hb button,:host([nv]) .popup h2 button.back{background:rgba(255,255,255,.06);border-color:var(--line)}
    :host([nv]) .popup .big{font-size:30px;letter-spacing:-.8px}
    :host([nv]) .popup .sub{color:var(--fg-2);opacity:1}
    :host([nv]) .popup li,:host([nv]) .popup .act,:host([nv]) .popup .form .f,:host([nv]) .popup .pages a{background:rgba(255,255,255,.04);border-color:var(--line);border-radius:16px}
    :host([nv]) .popup li.on{background:rgba(196,172,136,.15);border-color:rgba(196,172,136,.32)}
    :host([nv]) .popup li .st{font-size:12.5px;font-weight:600;letter-spacing:0;text-transform:none;color:var(--fg-2);opacity:1}
    :host([nv]) .popup li.on .st{color:#c4ac88}
    :host([nv]) .popup .modes button,:host([nv]) .popup .therm button,:host([nv]) .popup .chips button{background:rgba(255,255,255,.05);border-color:var(--line);text-transform:none;letter-spacing:.1px}
    :host([nv]) .popup .modes button{font-size:13px;font-weight:600;padding:12px 0}
    :host([nv]) .popup .therm button{border-radius:16px}
    :host([nv]) .popup .modes button.on,:host([nv]) .popup .chips button.on{background:var(--sel);color:var(--sel-fg);border-color:transparent}
    :host([nv]) input[type=range]:not(.hue):not(.ct){background:rgba(255,255,255,.14)}
    :host([nv]) input[type=range]::-webkit-slider-thumb{background:#c4ac88;box-shadow:0 0 0 4px rgba(196,172,136,.22)}
    :host([nv]) input[type=range]::-moz-range-thumb{background:#c4ac88}
    :host([nv]) input[type=range].hue::-webkit-slider-thumb,:host([nv]) input[type=range].ct::-webkit-slider-thumb{background:#fff}
    :host([nv]) .pmenu{background:#1c1815;border-color:rgba(255,255,255,.07);border-radius:22px}
    :host([nv]) .toast.info{background:#2a241f;border-color:rgba(255,255,255,.08)}
  }
`;
