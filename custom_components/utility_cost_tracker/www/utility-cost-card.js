/*! utility-cost-card 2.0.1 | MIT License */
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __decorateClass = (decorators, target, key, kind) => {
  var result = kind > 1 ? void 0 : kind ? __getOwnPropDesc(target, key) : target;
  for (var i5 = decorators.length - 1, decorator; i5 >= 0; i5--)
    if (decorator = decorators[i5])
      result = (kind ? decorator(target, key, result) : decorator(result)) || result;
  if (kind && result) __defProp(target, key, result);
  return result;
};

// node_modules/@lit/reactive-element/css-tag.js
var t = globalThis;
var e = t.ShadowRoot && (void 0 === t.ShadyCSS || t.ShadyCSS.nativeShadow) && "adoptedStyleSheets" in Document.prototype && "replace" in CSSStyleSheet.prototype;
var s = /* @__PURE__ */ Symbol();
var o = /* @__PURE__ */ new WeakMap();
var n = class {
  constructor(t3, e5, o6) {
    if (this._$cssResult$ = true, o6 !== s) throw Error("CSSResult is not constructable. Use `unsafeCSS` or `css` instead.");
    this.cssText = t3, this.t = e5;
  }
  get styleSheet() {
    let t3 = this.o;
    const s4 = this.t;
    if (e && void 0 === t3) {
      const e5 = void 0 !== s4 && 1 === s4.length;
      e5 && (t3 = o.get(s4)), void 0 === t3 && ((this.o = t3 = new CSSStyleSheet()).replaceSync(this.cssText), e5 && o.set(s4, t3));
    }
    return t3;
  }
  toString() {
    return this.cssText;
  }
};
var r = (t3) => new n("string" == typeof t3 ? t3 : t3 + "", void 0, s);
var i = (t3, ...e5) => {
  const o6 = 1 === t3.length ? t3[0] : e5.reduce((e6, s4, o7) => e6 + ((t4) => {
    if (true === t4._$cssResult$) return t4.cssText;
    if ("number" == typeof t4) return t4;
    throw Error("Value passed to 'css' function must be a 'css' function result: " + t4 + ". Use 'unsafeCSS' to pass non-literal values, but take care to ensure page security.");
  })(s4) + t3[o7 + 1], t3[0]);
  return new n(o6, t3, s);
};
var S = (s4, o6) => {
  if (e) s4.adoptedStyleSheets = o6.map((t3) => t3 instanceof CSSStyleSheet ? t3 : t3.styleSheet);
  else for (const e5 of o6) {
    const o7 = document.createElement("style"), n5 = t.litNonce;
    void 0 !== n5 && o7.setAttribute("nonce", n5), o7.textContent = e5.cssText, s4.appendChild(o7);
  }
};
var c = e ? (t3) => t3 : (t3) => t3 instanceof CSSStyleSheet ? ((t4) => {
  let e5 = "";
  for (const s4 of t4.cssRules) e5 += s4.cssText;
  return r(e5);
})(t3) : t3;

// node_modules/@lit/reactive-element/reactive-element.js
var { is: i2, defineProperty: e2, getOwnPropertyDescriptor: h, getOwnPropertyNames: r2, getOwnPropertySymbols: o2, getPrototypeOf: n2 } = Object;
var a = globalThis;
var c2 = a.trustedTypes;
var l = c2 ? c2.emptyScript : "";
var p = a.reactiveElementPolyfillSupport;
var d = (t3, s4) => t3;
var u = { toAttribute(t3, s4) {
  switch (s4) {
    case Boolean:
      t3 = t3 ? l : null;
      break;
    case Object:
    case Array:
      t3 = null == t3 ? t3 : JSON.stringify(t3);
  }
  return t3;
}, fromAttribute(t3, s4) {
  let i5 = t3;
  switch (s4) {
    case Boolean:
      i5 = null !== t3;
      break;
    case Number:
      i5 = null === t3 ? null : Number(t3);
      break;
    case Object:
    case Array:
      try {
        i5 = JSON.parse(t3);
      } catch (t4) {
        i5 = null;
      }
  }
  return i5;
} };
var f = (t3, s4) => !i2(t3, s4);
var b = { attribute: true, type: String, converter: u, reflect: false, useDefault: false, hasChanged: f };
Symbol.metadata ?? (Symbol.metadata = /* @__PURE__ */ Symbol("metadata")), a.litPropertyMetadata ?? (a.litPropertyMetadata = /* @__PURE__ */ new WeakMap());
var y = class extends HTMLElement {
  static addInitializer(t3) {
    this._$Ei(), (this.l ?? (this.l = [])).push(t3);
  }
  static get observedAttributes() {
    return this.finalize(), this._$Eh && [...this._$Eh.keys()];
  }
  static createProperty(t3, s4 = b) {
    if (s4.state && (s4.attribute = false), this._$Ei(), this.prototype.hasOwnProperty(t3) && ((s4 = Object.create(s4)).wrapped = true), this.elementProperties.set(t3, s4), !s4.noAccessor) {
      const i5 = /* @__PURE__ */ Symbol(), h3 = this.getPropertyDescriptor(t3, i5, s4);
      void 0 !== h3 && e2(this.prototype, t3, h3);
    }
  }
  static getPropertyDescriptor(t3, s4, i5) {
    const { get: e5, set: r6 } = h(this.prototype, t3) ?? { get() {
      return this[s4];
    }, set(t4) {
      this[s4] = t4;
    } };
    return { get: e5, set(s5) {
      const h3 = e5?.call(this);
      r6?.call(this, s5), this.requestUpdate(t3, h3, i5);
    }, configurable: true, enumerable: true };
  }
  static getPropertyOptions(t3) {
    return this.elementProperties.get(t3) ?? b;
  }
  static _$Ei() {
    if (this.hasOwnProperty(d("elementProperties"))) return;
    const t3 = n2(this);
    t3.finalize(), void 0 !== t3.l && (this.l = [...t3.l]), this.elementProperties = new Map(t3.elementProperties);
  }
  static finalize() {
    if (this.hasOwnProperty(d("finalized"))) return;
    if (this.finalized = true, this._$Ei(), this.hasOwnProperty(d("properties"))) {
      const t4 = this.properties, s4 = [...r2(t4), ...o2(t4)];
      for (const i5 of s4) this.createProperty(i5, t4[i5]);
    }
    const t3 = this[Symbol.metadata];
    if (null !== t3) {
      const s4 = litPropertyMetadata.get(t3);
      if (void 0 !== s4) for (const [t4, i5] of s4) this.elementProperties.set(t4, i5);
    }
    this._$Eh = /* @__PURE__ */ new Map();
    for (const [t4, s4] of this.elementProperties) {
      const i5 = this._$Eu(t4, s4);
      void 0 !== i5 && this._$Eh.set(i5, t4);
    }
    this.elementStyles = this.finalizeStyles(this.styles);
  }
  static finalizeStyles(s4) {
    const i5 = [];
    if (Array.isArray(s4)) {
      const e5 = new Set(s4.flat(1 / 0).reverse());
      for (const s5 of e5) i5.unshift(c(s5));
    } else void 0 !== s4 && i5.push(c(s4));
    return i5;
  }
  static _$Eu(t3, s4) {
    const i5 = s4.attribute;
    return false === i5 ? void 0 : "string" == typeof i5 ? i5 : "string" == typeof t3 ? t3.toLowerCase() : void 0;
  }
  constructor() {
    super(), this._$Ep = void 0, this.isUpdatePending = false, this.hasUpdated = false, this._$Em = null, this._$Ev();
  }
  _$Ev() {
    this._$ES = new Promise((t3) => this.enableUpdating = t3), this._$AL = /* @__PURE__ */ new Map(), this._$E_(), this.requestUpdate(), this.constructor.l?.forEach((t3) => t3(this));
  }
  addController(t3) {
    (this._$EO ?? (this._$EO = /* @__PURE__ */ new Set())).add(t3), void 0 !== this.renderRoot && this.isConnected && t3.hostConnected?.();
  }
  removeController(t3) {
    this._$EO?.delete(t3);
  }
  _$E_() {
    const t3 = /* @__PURE__ */ new Map(), s4 = this.constructor.elementProperties;
    for (const i5 of s4.keys()) this.hasOwnProperty(i5) && (t3.set(i5, this[i5]), delete this[i5]);
    t3.size > 0 && (this._$Ep = t3);
  }
  createRenderRoot() {
    const t3 = this.shadowRoot ?? this.attachShadow(this.constructor.shadowRootOptions);
    return S(t3, this.constructor.elementStyles), t3;
  }
  connectedCallback() {
    this.renderRoot ?? (this.renderRoot = this.createRenderRoot()), this.enableUpdating(true), this._$EO?.forEach((t3) => t3.hostConnected?.());
  }
  enableUpdating(t3) {
  }
  disconnectedCallback() {
    this._$EO?.forEach((t3) => t3.hostDisconnected?.());
  }
  attributeChangedCallback(t3, s4, i5) {
    this._$AK(t3, i5);
  }
  _$ET(t3, s4) {
    const i5 = this.constructor.elementProperties.get(t3), e5 = this.constructor._$Eu(t3, i5);
    if (void 0 !== e5 && true === i5.reflect) {
      const h3 = (void 0 !== i5.converter?.toAttribute ? i5.converter : u).toAttribute(s4, i5.type);
      this._$Em = t3, null == h3 ? this.removeAttribute(e5) : this.setAttribute(e5, h3), this._$Em = null;
    }
  }
  _$AK(t3, s4) {
    const i5 = this.constructor, e5 = i5._$Eh.get(t3);
    if (void 0 !== e5 && this._$Em !== e5) {
      const t4 = i5.getPropertyOptions(e5), h3 = "function" == typeof t4.converter ? { fromAttribute: t4.converter } : void 0 !== t4.converter?.fromAttribute ? t4.converter : u;
      this._$Em = e5;
      const r6 = h3.fromAttribute(s4, t4.type);
      this[e5] = r6 ?? this._$Ej?.get(e5) ?? r6, this._$Em = null;
    }
  }
  requestUpdate(t3, s4, i5, e5 = false, h3) {
    if (void 0 !== t3) {
      const r6 = this.constructor;
      if (false === e5 && (h3 = this[t3]), i5 ?? (i5 = r6.getPropertyOptions(t3)), !((i5.hasChanged ?? f)(h3, s4) || i5.useDefault && i5.reflect && h3 === this._$Ej?.get(t3) && !this.hasAttribute(r6._$Eu(t3, i5)))) return;
      this.C(t3, s4, i5);
    }
    false === this.isUpdatePending && (this._$ES = this._$EP());
  }
  C(t3, s4, { useDefault: i5, reflect: e5, wrapped: h3 }, r6) {
    i5 && !(this._$Ej ?? (this._$Ej = /* @__PURE__ */ new Map())).has(t3) && (this._$Ej.set(t3, r6 ?? s4 ?? this[t3]), true !== h3 || void 0 !== r6) || (this._$AL.has(t3) || (this.hasUpdated || i5 || (s4 = void 0), this._$AL.set(t3, s4)), true === e5 && this._$Em !== t3 && (this._$Eq ?? (this._$Eq = /* @__PURE__ */ new Set())).add(t3));
  }
  async _$EP() {
    this.isUpdatePending = true;
    try {
      await this._$ES;
    } catch (t4) {
      Promise.reject(t4);
    }
    const t3 = this.scheduleUpdate();
    return null != t3 && await t3, !this.isUpdatePending;
  }
  scheduleUpdate() {
    return this.performUpdate();
  }
  performUpdate() {
    if (!this.isUpdatePending) return;
    if (!this.hasUpdated) {
      if (this.renderRoot ?? (this.renderRoot = this.createRenderRoot()), this._$Ep) {
        for (const [t5, s5] of this._$Ep) this[t5] = s5;
        this._$Ep = void 0;
      }
      const t4 = this.constructor.elementProperties;
      if (t4.size > 0) for (const [s5, i5] of t4) {
        const { wrapped: t5 } = i5, e5 = this[s5];
        true !== t5 || this._$AL.has(s5) || void 0 === e5 || this.C(s5, void 0, i5, e5);
      }
    }
    let t3 = false;
    const s4 = this._$AL;
    try {
      t3 = this.shouldUpdate(s4), t3 ? (this.willUpdate(s4), this._$EO?.forEach((t4) => t4.hostUpdate?.()), this.update(s4)) : this._$EM();
    } catch (s5) {
      throw t3 = false, this._$EM(), s5;
    }
    t3 && this._$AE(s4);
  }
  willUpdate(t3) {
  }
  _$AE(t3) {
    this._$EO?.forEach((t4) => t4.hostUpdated?.()), this.hasUpdated || (this.hasUpdated = true, this.firstUpdated(t3)), this.updated(t3);
  }
  _$EM() {
    this._$AL = /* @__PURE__ */ new Map(), this.isUpdatePending = false;
  }
  get updateComplete() {
    return this.getUpdateComplete();
  }
  getUpdateComplete() {
    return this._$ES;
  }
  shouldUpdate(t3) {
    return true;
  }
  update(t3) {
    this._$Eq && (this._$Eq = this._$Eq.forEach((t4) => this._$ET(t4, this[t4]))), this._$EM();
  }
  updated(t3) {
  }
  firstUpdated(t3) {
  }
};
y.elementStyles = [], y.shadowRootOptions = { mode: "open" }, y[d("elementProperties")] = /* @__PURE__ */ new Map(), y[d("finalized")] = /* @__PURE__ */ new Map(), p?.({ ReactiveElement: y }), (a.reactiveElementVersions ?? (a.reactiveElementVersions = [])).push("2.1.2");

// node_modules/lit-html/lit-html.js
var t2 = globalThis;
var i3 = (t3) => t3;
var s2 = t2.trustedTypes;
var e3 = s2 ? s2.createPolicy("lit-html", { createHTML: (t3) => t3 }) : void 0;
var h2 = "$lit$";
var o3 = `lit$${Math.random().toFixed(9).slice(2)}$`;
var n3 = "?" + o3;
var r3 = `<${n3}>`;
var l2 = document;
var c3 = () => l2.createComment("");
var a2 = (t3) => null === t3 || "object" != typeof t3 && "function" != typeof t3;
var u2 = Array.isArray;
var d2 = (t3) => u2(t3) || "function" == typeof t3?.[Symbol.iterator];
var f2 = "[ 	\n\f\r]";
var v = /<(?:(!--|\/[^a-zA-Z])|(\/?[a-zA-Z][^>\s]*)|(\/?$))/g;
var _ = /-->/g;
var m = />/g;
var p2 = RegExp(`>|${f2}(?:([^\\s"'>=/]+)(${f2}*=${f2}*(?:[^ 	
\f\r"'\`<>=]|("|')|))|$)`, "g");
var g = /'/g;
var $ = /"/g;
var y2 = /^(?:script|style|textarea|title)$/i;
var x = (t3) => (i5, ...s4) => ({ _$litType$: t3, strings: i5, values: s4 });
var b2 = x(1);
var w = x(2);
var T = x(3);
var E = /* @__PURE__ */ Symbol.for("lit-noChange");
var A = /* @__PURE__ */ Symbol.for("lit-nothing");
var C = /* @__PURE__ */ new WeakMap();
var P = l2.createTreeWalker(l2, 129);
function V(t3, i5) {
  if (!u2(t3) || !t3.hasOwnProperty("raw")) throw Error("invalid template strings array");
  return void 0 !== e3 ? e3.createHTML(i5) : i5;
}
var N = (t3, i5) => {
  const s4 = t3.length - 1, e5 = [];
  let n5, l3 = 2 === i5 ? "<svg>" : 3 === i5 ? "<math>" : "", c4 = v;
  for (let i6 = 0; i6 < s4; i6++) {
    const s5 = t3[i6];
    let a3, u3, d3 = -1, f3 = 0;
    for (; f3 < s5.length && (c4.lastIndex = f3, u3 = c4.exec(s5), null !== u3); ) f3 = c4.lastIndex, c4 === v ? "!--" === u3[1] ? c4 = _ : void 0 !== u3[1] ? c4 = m : void 0 !== u3[2] ? (y2.test(u3[2]) && (n5 = RegExp("</" + u3[2], "g")), c4 = p2) : void 0 !== u3[3] && (c4 = p2) : c4 === p2 ? ">" === u3[0] ? (c4 = n5 ?? v, d3 = -1) : void 0 === u3[1] ? d3 = -2 : (d3 = c4.lastIndex - u3[2].length, a3 = u3[1], c4 = void 0 === u3[3] ? p2 : '"' === u3[3] ? $ : g) : c4 === $ || c4 === g ? c4 = p2 : c4 === _ || c4 === m ? c4 = v : (c4 = p2, n5 = void 0);
    const x2 = c4 === p2 && t3[i6 + 1].startsWith("/>") ? " " : "";
    l3 += c4 === v ? s5 + r3 : d3 >= 0 ? (e5.push(a3), s5.slice(0, d3) + h2 + s5.slice(d3) + o3 + x2) : s5 + o3 + (-2 === d3 ? i6 : x2);
  }
  return [V(t3, l3 + (t3[s4] || "<?>") + (2 === i5 ? "</svg>" : 3 === i5 ? "</math>" : "")), e5];
};
var S2 = class _S {
  constructor({ strings: t3, _$litType$: i5 }, e5) {
    let r6;
    this.parts = [];
    let l3 = 0, a3 = 0;
    const u3 = t3.length - 1, d3 = this.parts, [f3, v2] = N(t3, i5);
    if (this.el = _S.createElement(f3, e5), P.currentNode = this.el.content, 2 === i5 || 3 === i5) {
      const t4 = this.el.content.firstChild;
      t4.replaceWith(...t4.childNodes);
    }
    for (; null !== (r6 = P.nextNode()) && d3.length < u3; ) {
      if (1 === r6.nodeType) {
        if (r6.hasAttributes()) for (const t4 of r6.getAttributeNames()) if (t4.endsWith(h2)) {
          const i6 = v2[a3++], s4 = r6.getAttribute(t4).split(o3), e6 = /([.?@])?(.*)/.exec(i6);
          d3.push({ type: 1, index: l3, name: e6[2], strings: s4, ctor: "." === e6[1] ? I : "?" === e6[1] ? L : "@" === e6[1] ? z : H }), r6.removeAttribute(t4);
        } else t4.startsWith(o3) && (d3.push({ type: 6, index: l3 }), r6.removeAttribute(t4));
        if (y2.test(r6.tagName)) {
          const t4 = r6.textContent.split(o3), i6 = t4.length - 1;
          if (i6 > 0) {
            r6.textContent = s2 ? s2.emptyScript : "";
            for (let s4 = 0; s4 < i6; s4++) r6.append(t4[s4], c3()), P.nextNode(), d3.push({ type: 2, index: ++l3 });
            r6.append(t4[i6], c3());
          }
        }
      } else if (8 === r6.nodeType) if (r6.data === n3) d3.push({ type: 2, index: l3 });
      else {
        let t4 = -1;
        for (; -1 !== (t4 = r6.data.indexOf(o3, t4 + 1)); ) d3.push({ type: 7, index: l3 }), t4 += o3.length - 1;
      }
      l3++;
    }
  }
  static createElement(t3, i5) {
    const s4 = l2.createElement("template");
    return s4.innerHTML = t3, s4;
  }
};
function M(t3, i5, s4 = t3, e5) {
  if (i5 === E) return i5;
  let h3 = void 0 !== e5 ? s4._$Co?.[e5] : s4._$Cl;
  const o6 = a2(i5) ? void 0 : i5._$litDirective$;
  return h3?.constructor !== o6 && (h3?._$AO?.(false), void 0 === o6 ? h3 = void 0 : (h3 = new o6(t3), h3._$AT(t3, s4, e5)), void 0 !== e5 ? (s4._$Co ?? (s4._$Co = []))[e5] = h3 : s4._$Cl = h3), void 0 !== h3 && (i5 = M(t3, h3._$AS(t3, i5.values), h3, e5)), i5;
}
var R = class {
  constructor(t3, i5) {
    this._$AV = [], this._$AN = void 0, this._$AD = t3, this._$AM = i5;
  }
  get parentNode() {
    return this._$AM.parentNode;
  }
  get _$AU() {
    return this._$AM._$AU;
  }
  u(t3) {
    const { el: { content: i5 }, parts: s4 } = this._$AD, e5 = (t3?.creationScope ?? l2).importNode(i5, true);
    P.currentNode = e5;
    let h3 = P.nextNode(), o6 = 0, n5 = 0, r6 = s4[0];
    for (; void 0 !== r6; ) {
      if (o6 === r6.index) {
        let i6;
        2 === r6.type ? i6 = new k(h3, h3.nextSibling, this, t3) : 1 === r6.type ? i6 = new r6.ctor(h3, r6.name, r6.strings, this, t3) : 6 === r6.type && (i6 = new Z(h3, this, t3)), this._$AV.push(i6), r6 = s4[++n5];
      }
      o6 !== r6?.index && (h3 = P.nextNode(), o6++);
    }
    return P.currentNode = l2, e5;
  }
  p(t3) {
    let i5 = 0;
    for (const s4 of this._$AV) void 0 !== s4 && (void 0 !== s4.strings ? (s4._$AI(t3, s4, i5), i5 += s4.strings.length - 2) : s4._$AI(t3[i5])), i5++;
  }
};
var k = class _k {
  get _$AU() {
    return this._$AM?._$AU ?? this._$Cv;
  }
  constructor(t3, i5, s4, e5) {
    this.type = 2, this._$AH = A, this._$AN = void 0, this._$AA = t3, this._$AB = i5, this._$AM = s4, this.options = e5, this._$Cv = e5?.isConnected ?? true;
  }
  get parentNode() {
    let t3 = this._$AA.parentNode;
    const i5 = this._$AM;
    return void 0 !== i5 && 11 === t3?.nodeType && (t3 = i5.parentNode), t3;
  }
  get startNode() {
    return this._$AA;
  }
  get endNode() {
    return this._$AB;
  }
  _$AI(t3, i5 = this) {
    t3 = M(this, t3, i5), a2(t3) ? t3 === A || null == t3 || "" === t3 ? (this._$AH !== A && this._$AR(), this._$AH = A) : t3 !== this._$AH && t3 !== E && this._(t3) : void 0 !== t3._$litType$ ? this.$(t3) : void 0 !== t3.nodeType ? this.T(t3) : d2(t3) ? this.k(t3) : this._(t3);
  }
  O(t3) {
    return this._$AA.parentNode.insertBefore(t3, this._$AB);
  }
  T(t3) {
    this._$AH !== t3 && (this._$AR(), this._$AH = this.O(t3));
  }
  _(t3) {
    this._$AH !== A && a2(this._$AH) ? this._$AA.nextSibling.data = t3 : this.T(l2.createTextNode(t3)), this._$AH = t3;
  }
  $(t3) {
    const { values: i5, _$litType$: s4 } = t3, e5 = "number" == typeof s4 ? this._$AC(t3) : (void 0 === s4.el && (s4.el = S2.createElement(V(s4.h, s4.h[0]), this.options)), s4);
    if (this._$AH?._$AD === e5) this._$AH.p(i5);
    else {
      const t4 = new R(e5, this), s5 = t4.u(this.options);
      t4.p(i5), this.T(s5), this._$AH = t4;
    }
  }
  _$AC(t3) {
    let i5 = C.get(t3.strings);
    return void 0 === i5 && C.set(t3.strings, i5 = new S2(t3)), i5;
  }
  k(t3) {
    u2(this._$AH) || (this._$AH = [], this._$AR());
    const i5 = this._$AH;
    let s4, e5 = 0;
    for (const h3 of t3) e5 === i5.length ? i5.push(s4 = new _k(this.O(c3()), this.O(c3()), this, this.options)) : s4 = i5[e5], s4._$AI(h3), e5++;
    e5 < i5.length && (this._$AR(s4 && s4._$AB.nextSibling, e5), i5.length = e5);
  }
  _$AR(t3 = this._$AA.nextSibling, s4) {
    for (this._$AP?.(false, true, s4); t3 !== this._$AB; ) {
      const s5 = i3(t3).nextSibling;
      i3(t3).remove(), t3 = s5;
    }
  }
  setConnected(t3) {
    void 0 === this._$AM && (this._$Cv = t3, this._$AP?.(t3));
  }
};
var H = class {
  get tagName() {
    return this.element.tagName;
  }
  get _$AU() {
    return this._$AM._$AU;
  }
  constructor(t3, i5, s4, e5, h3) {
    this.type = 1, this._$AH = A, this._$AN = void 0, this.element = t3, this.name = i5, this._$AM = e5, this.options = h3, s4.length > 2 || "" !== s4[0] || "" !== s4[1] ? (this._$AH = Array(s4.length - 1).fill(new String()), this.strings = s4) : this._$AH = A;
  }
  _$AI(t3, i5 = this, s4, e5) {
    const h3 = this.strings;
    let o6 = false;
    if (void 0 === h3) t3 = M(this, t3, i5, 0), o6 = !a2(t3) || t3 !== this._$AH && t3 !== E, o6 && (this._$AH = t3);
    else {
      const e6 = t3;
      let n5, r6;
      for (t3 = h3[0], n5 = 0; n5 < h3.length - 1; n5++) r6 = M(this, e6[s4 + n5], i5, n5), r6 === E && (r6 = this._$AH[n5]), o6 || (o6 = !a2(r6) || r6 !== this._$AH[n5]), r6 === A ? t3 = A : t3 !== A && (t3 += (r6 ?? "") + h3[n5 + 1]), this._$AH[n5] = r6;
    }
    o6 && !e5 && this.j(t3);
  }
  j(t3) {
    t3 === A ? this.element.removeAttribute(this.name) : this.element.setAttribute(this.name, t3 ?? "");
  }
};
var I = class extends H {
  constructor() {
    super(...arguments), this.type = 3;
  }
  j(t3) {
    this.element[this.name] = t3 === A ? void 0 : t3;
  }
};
var L = class extends H {
  constructor() {
    super(...arguments), this.type = 4;
  }
  j(t3) {
    this.element.toggleAttribute(this.name, !!t3 && t3 !== A);
  }
};
var z = class extends H {
  constructor(t3, i5, s4, e5, h3) {
    super(t3, i5, s4, e5, h3), this.type = 5;
  }
  _$AI(t3, i5 = this) {
    if ((t3 = M(this, t3, i5, 0) ?? A) === E) return;
    const s4 = this._$AH, e5 = t3 === A && s4 !== A || t3.capture !== s4.capture || t3.once !== s4.once || t3.passive !== s4.passive, h3 = t3 !== A && (s4 === A || e5);
    e5 && this.element.removeEventListener(this.name, this, s4), h3 && this.element.addEventListener(this.name, this, t3), this._$AH = t3;
  }
  handleEvent(t3) {
    "function" == typeof this._$AH ? this._$AH.call(this.options?.host ?? this.element, t3) : this._$AH.handleEvent(t3);
  }
};
var Z = class {
  constructor(t3, i5, s4) {
    this.element = t3, this.type = 6, this._$AN = void 0, this._$AM = i5, this.options = s4;
  }
  get _$AU() {
    return this._$AM._$AU;
  }
  _$AI(t3) {
    M(this, t3);
  }
};
var B = t2.litHtmlPolyfillSupport;
B?.(S2, k), (t2.litHtmlVersions ?? (t2.litHtmlVersions = [])).push("3.3.3");
var D = (t3, i5, s4) => {
  const e5 = s4?.renderBefore ?? i5;
  let h3 = e5._$litPart$;
  if (void 0 === h3) {
    const t4 = s4?.renderBefore ?? null;
    e5._$litPart$ = h3 = new k(i5.insertBefore(c3(), t4), t4, void 0, s4 ?? {});
  }
  return h3._$AI(t3), h3;
};

// node_modules/lit-element/lit-element.js
var s3 = globalThis;
var i4 = class extends y {
  constructor() {
    super(...arguments), this.renderOptions = { host: this }, this._$Do = void 0;
  }
  createRenderRoot() {
    var _a;
    const t3 = super.createRenderRoot();
    return (_a = this.renderOptions).renderBefore ?? (_a.renderBefore = t3.firstChild), t3;
  }
  update(t3) {
    const r6 = this.render();
    this.hasUpdated || (this.renderOptions.isConnected = this.isConnected), super.update(t3), this._$Do = D(r6, this.renderRoot, this.renderOptions);
  }
  connectedCallback() {
    super.connectedCallback(), this._$Do?.setConnected(true);
  }
  disconnectedCallback() {
    super.disconnectedCallback(), this._$Do?.setConnected(false);
  }
  render() {
    return E;
  }
};
i4._$litElement$ = true, i4["finalized"] = true, s3.litElementHydrateSupport?.({ LitElement: i4 });
var o4 = s3.litElementPolyfillSupport;
o4?.({ LitElement: i4 });
(s3.litElementVersions ?? (s3.litElementVersions = [])).push("4.2.2");

// node_modules/@lit/reactive-element/decorators/property.js
var o5 = { attribute: true, type: String, converter: u, reflect: false, hasChanged: f };
var r4 = (t3 = o5, e5, r6) => {
  const { kind: n5, metadata: i5 } = r6;
  let s4 = globalThis.litPropertyMetadata.get(i5);
  if (void 0 === s4 && globalThis.litPropertyMetadata.set(i5, s4 = /* @__PURE__ */ new Map()), "setter" === n5 && ((t3 = Object.create(t3)).wrapped = true), s4.set(r6.name, t3), "accessor" === n5) {
    const { name: o6 } = r6;
    return { set(r7) {
      const n6 = e5.get.call(this);
      e5.set.call(this, r7), this.requestUpdate(o6, n6, t3, true, r7);
    }, init(e6) {
      return void 0 !== e6 && this.C(o6, void 0, t3, e6), e6;
    } };
  }
  if ("setter" === n5) {
    const { name: o6 } = r6;
    return function(r7) {
      const n6 = this[o6];
      e5.call(this, r7), this.requestUpdate(o6, n6, t3, true, r7);
    };
  }
  throw Error("Unsupported decorator location: " + n5);
};
function n4(t3) {
  return (e5, o6) => "object" == typeof o6 ? r4(t3, e5, o6) : ((t4, e6, o7) => {
    const r6 = e6.hasOwnProperty(o7);
    return e6.constructor.createProperty(o7, t4), r6 ? Object.getOwnPropertyDescriptor(e6, o7) : void 0;
  })(t3, e5, o6);
}

// node_modules/@lit/reactive-element/decorators/state.js
function r5(r6) {
  return n4({ ...r6, state: true, attribute: false });
}

// src/const.ts
var CARD_VERSION = "2.0.1";
var DOMAIN = "utility_cost_tracker";
var REFRESH_MS = 6e4;
var PRICES_MS = 5 * 6e4;
var STATISTICS_DELAY_MS = 9e4;
var RATE_DAYS = 14;
var ICONS = {
  electricity: "mdi:lightning-bolt",
  electricity_production: "mdi:solar-power",
  water: "mdi:water",
  gas: "mdi:fire",
  district_heating: "mdi:radiator",
  other: "mdi:cash"
};
var PERIOD_ICONS = {
  hour: "mdi:clock-outline",
  day: "mdi:calendar-today",
  week: "mdi:calendar-week",
  month: "mdi:calendar-month",
  year: "mdi:calendar-blank"
};
var ELEMENT_COLOR_NAMES = ["primary", "purple", "success", "warning"];
var FALLBACKS = ["#03a9f4", "#926bc7", "#43a047", "#ffa600"];
var ELEMENT_COLORS = ELEMENT_COLOR_NAMES.map(
  (name, index) => `var(--utility-cost-color-${index + 1}, var(--${name}-color, ${FALLBACKS[index]}))`
);
var INCOME_COLOR_NAME = "success";
var INCOME_COLOR = "var(--utility-cost-income-color, var(--success-color, #43a047))";

// src/format.ts
var numbers = /* @__PURE__ */ new Map();
var dates = /* @__PURE__ */ new Map();
function kept(made, language, options, make) {
  const key = `${language}|${JSON.stringify(options)}`;
  const format = made.get(key) ?? make();
  made.set(key, format);
  return format;
}
function numberFormat(language, options) {
  return kept(numbers, language, options, () => new Intl.NumberFormat(language, options));
}
function dateFormat(language, options) {
  return kept(dates, language, options, () => new Intl.DateTimeFormat(language, options));
}

// src/periods.ts
var PERIODS = ["hour", "day", "week", "month", "year"];
var PARTS = { day: "hour", week: "day", month: "day", year: "month" };
var HOUR_MS = 36e5;
var formats = /* @__PURE__ */ new Map();
function wall(at, zone) {
  const key = zone ?? "";
  let format = formats.get(key);
  if (!format) {
    format = new Intl.DateTimeFormat("en-CA", {
      timeZone: zone,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit"
    });
    formats.set(key, format);
  }
  const parts = {};
  for (const part of format.formatToParts(at)) {
    parts[part.type] = Number(part.value);
  }
  return { year: parts.year, month: parts.month, day: parts.day, hour: parts.hour, minute: parts.minute };
}
var asUtc = (reading) => Date.UTC(reading.year, reading.month - 1, reading.day, reading.hour, reading.minute);
function moment(reading, zone) {
  const target = asUtc(reading);
  let at = target - (asUtc(wall(target, zone)) - target);
  at = target - (asUtc(wall(at, zone)) - at);
  const earlier = at - HOUR_MS;
  return asUtc(wall(earlier, zone)) === target ? earlier : at;
}
function periodStart(period, at, zone) {
  const reading = wall(at, zone);
  if (period === "hour") {
    return at - reading.minute * 6e4 - at % 6e4;
  }
  const start = { ...reading, hour: 0, minute: 0 };
  if (period === "week") {
    const weekday = (new Date(Date.UTC(start.year, start.month - 1, start.day)).getUTCDay() + 6) % 7;
    start.day -= weekday;
  } else if (period === "month") {
    start.day = 1;
  } else if (period === "year") {
    start.day = 1;
    start.month = 1;
  }
  return moment(normal(start), zone);
}
function shift(period, start, count, zone) {
  if (period === "hour") {
    return start + count * HOUR_MS;
  }
  const reading = wall(start, zone);
  if (period === "day") {
    reading.day += count;
  } else if (period === "week") {
    reading.day += 7 * count;
  } else if (period === "month") {
    reading.month += count;
  } else {
    reading.year += count;
  }
  return moment(normal(reading), zone);
}
function normal(reading) {
  const date = new Date(Date.UTC(reading.year, reading.month - 1, reading.day, reading.hour, reading.minute));
  return {
    year: date.getUTCFullYear(),
    month: date.getUTCMonth() + 1,
    day: date.getUTCDate(),
    hour: date.getUTCHours(),
    minute: date.getUTCMinutes()
  };
}
function covers(period, other) {
  return PERIODS.indexOf(period) >= PERIODS.indexOf(other);
}
function weekNumber(start, zone) {
  const reading = wall(start, zone);
  const thursday = new Date(Date.UTC(reading.year, reading.month - 1, reading.day + 3));
  const first = Date.UTC(thursday.getUTCFullYear(), 0, 1);
  return Math.floor((thursday.getTime() - first) / (7 * 24 * HOUR_MS)) + 1;
}
function hourOf(at, zone) {
  return wall(at, zone).hour;
}
function clock(at, language, zone) {
  const twelve = dateFormat(language, { hour: "numeric" }).resolvedOptions().hour12;
  return dateFormat(language, { hour: twelve ? "numeric" : "2-digit", minute: "2-digit", timeZone: zone }).format(at);
}

// src/cost.ts
function emptyLedger() {
  return { items: {}, consumption: 0 };
}
function add(ledger, more, factor = 1) {
  var _a;
  for (const [id, amount] of Object.entries(more.items)) {
    const sum2 = (_a = ledger.items)[id] ?? (_a[id] = { amount: 0, tax: 0 });
    sum2.amount += amount.amount * factor;
    sum2.tax += amount.tax * factor;
  }
  ledger.consumption += more.consumption * factor;
  return ledger;
}
var REMOVED = "";
var REMOVED_COLOR = "var(--secondary-text-color)";
function countsUp(element, positive) {
  return Boolean(element.income) === (positive === "income");
}
function defaultPositive(site) {
  return site.utility === "electricity_production" ? "income" : "costs";
}
function inPeriod(item, period) {
  return item.kind !== "fixed_fee" || item.fee_period === null || covers(period, item.fee_period);
}
function colorPlace(site, element) {
  return site.elements.filter((other) => Boolean(other.income) === Boolean(element.income)).indexOf(element);
}
function elementColor(site, element, colors = {}) {
  const picked = colors[element.id];
  if (picked && picked !== "default") {
    return /^[a-z-]+$/.test(picked) ? `var(--${picked}-color)` : picked;
  }
  return element.income ? INCOME_COLOR : ELEMENT_COLORS[colorPlace(site, element) % ELEMENT_COLORS.length];
}
function itemColor(site, item, picked, colors) {
  const mine = site.items.filter((other) => other.element === item.element && picked.includes(other.id));
  const place = mine.indexOf(item);
  const element = site.elements.find((candidate) => candidate.id === item.element);
  if (place < 0 || !element) {
    return void 0;
  }
  const share = Math.round(68 - place * (48 / mine.length));
  return `color-mix(in srgb, ${elementColor(site, element, colors)} ${share}%, var(--primary-text-color))`;
}
function shown(site, ledger, period, options) {
  const result = { elements: [], beforeTax: 0, tax: 0, total: 0, segments: [], against: [] };
  const sides = [
    ...site.elements.filter((element) => countsUp(element, options.positive)),
    ...site.elements.filter((element) => !countsUp(element, options.positive))
  ];
  for (const element of sides) {
    if (options.hidden.includes(element.id)) {
      continue;
    }
    const sign = countsUp(element, options.positive) ? 1 : -1;
    const color = elementColor(site, element, options.colors);
    const items = [];
    const picked = [];
    let beforeTax = 0;
    let tax = 0;
    let rest = 0;
    for (const item of site.items) {
      if (item.element !== element.id || !inPeriod(item, period)) {
        continue;
      }
      const amount = ledger.items[item.id] ?? { amount: 0, tax: 0 };
      beforeTax += amount.amount;
      tax += amount.tax;
      const own2 = itemColor(site, item, options.picked, options.colors);
      items.push({ item, value: sign * (amount.amount + (options.tax === "included" ? amount.tax : 0)), color: own2 });
      const part = amount.amount + (options.tax === "none" ? 0 : amount.tax);
      if (own2) {
        picked.push({ name: item.name, value: Math.max(part, 0), color: own2 });
      } else {
        rest += part;
      }
    }
    result.elements.push({ element, color, sign, value: sign * (beforeTax + (options.tax === "included" ? tax : 0)), items });
    (sign > 0 ? result.segments : result.against).push({ name: element.name, value: Math.max(rest, 0), color }, ...picked);
    result.beforeTax += sign * beforeTax;
    result.tax += sign * tax;
  }
  removedItems(site, ledger, options, result);
  result.total = result.beforeTax + (options.tax === "none" ? 0 : result.tax);
  return result;
}
function removedItems(site, ledger, options, result) {
  const sign = options.positive === "costs" ? 1 : -1;
  const items = [];
  let beforeTax = 0;
  let tax = 0;
  for (const removed of site.removed ?? []) {
    const amount = ledger.items[removed.id];
    if (!amount || Math.abs(amount.amount) < 1e-9 && Math.abs(amount.tax) < 1e-9) {
      continue;
    }
    beforeTax += amount.amount;
    tax += amount.tax;
    items.push({
      item: { ...removed, element: REMOVED, kind: "removed", fee_period: null },
      value: sign * (amount.amount + (options.tax === "included" ? amount.tax : 0))
    });
  }
  if (!items.length) {
    return;
  }
  const element = { id: REMOVED, name: options.removed ?? "", tax: 0 };
  result.elements.push({
    element,
    color: REMOVED_COLOR,
    sign,
    value: sign * (beforeTax + (options.tax === "included" ? tax : 0)),
    items
  });
  (sign > 0 ? result.segments : result.against).push({
    name: element.name,
    value: Math.max(beforeTax + (options.tax === "none" ? 0 : tax), 0),
    color: REMOVED_COLOR
  });
  result.beforeTax += sign * beforeTax;
  result.tax += sign * tax;
}
function listed(element, lines) {
  return lines === "all" ? element.items : lines === "picked" ? element.items.filter((item) => item.color) : [];
}
function atRate(site, days, share, feeShare) {
  const rest = add(emptyLedger(), days, share);
  for (const item of site.items) {
    const amount = days.items[item.id];
    if (item.kind === "fixed_fee" && amount) {
      const factor = item.fee_period === "day" ? feeShare : 0;
      rest.items[item.id] = { amount: amount.amount * factor, tax: amount.tax * factor };
    }
  }
  return rest;
}
function sells(site) {
  return site.utility === "electricity_production";
}
function averagePrice(site, bill, consumption) {
  const metered = bill.elements.filter((element) => element.element.id !== REMOVED && Boolean(element.element.income) === sells(site)).flatMap((element) => element.items).filter((item) => item.item.kind !== "fixed_fee" && item.item.kind !== "removed").reduce((sum2, item) => sum2 + Math.abs(item.value), 0);
  return consumption > 0 ? metered / consumption * site.price_scale : void 0;
}

// src/data.ts
var HOUR_MS2 = 36e5;
var DAY_MS = 24 * HOUR_MS2;
var BUCKETS = { hour: "hour", day: "hour", week: "hour", month: "day", year: "day" };
var FIVE_MINUTES_MS = 3e5;
var StatisticsCache = class {
  constructor() {
    this.stamp = -1;
    this.asked = /* @__PURE__ */ new Map();
  }
  read(hass, now, ids, from, to, period, types) {
    const hour = periodStart("hour", now, hass.config?.time_zone);
    const stamp = hour / 6e4 * 2 + (now - hour >= STATISTICS_DELAY_MS ? 1 : 0);
    if (stamp !== this.stamp) {
      this.stamp = stamp;
      this.asked.clear();
    }
    const fresh = period === "5minute" ? Math.floor((now - STATISTICS_DELAY_MS) / FIVE_MINUTES_MS) : "";
    const key = [from, to, period, fresh, types.join(), ids.join()].join("|");
    let answer = this.asked.get(key);
    if (!answer) {
      answer = hass.callWS({
        type: "recorder/statistics_during_period",
        start_time: new Date(from).toISOString(),
        end_time: new Date(to).toISOString(),
        statistic_ids: ids,
        period,
        types
      });
      this.asked.set(key, answer);
      answer.catch(() => {
        if (this.asked.get(key) === answer) {
          this.asked.delete(key);
        }
      });
    }
    return answer;
  }
  clear() {
    this.asked.clear();
  }
};
function ledgerOf(site, statistics, from, to, cut = Infinity) {
  const sum2 = (id) => {
    let total2 = 0;
    for (const row of statistics[id] ?? []) {
      if (row.start < from || row.start >= to || row.start >= cut) {
        continue;
      }
      const share = row.end > cut ? (cut - row.start) / (row.end - row.start) : 1;
      total2 += (row.change ?? 0) * share;
    }
    return total2;
  };
  const ledger = emptyLedger();
  for (const item of [...site.items, ...site.removed ?? []]) {
    ledger.items[item.id] = { amount: sum2(item.cost_statistic), tax: sum2(item.tax_statistic) };
  }
  ledger.consumption = sum2(site.consumption_statistic);
  return ledger;
}
function running(site, rows, before) {
  const last = (id) => rows[id]?.at(-1)?.sum ?? before[id]?.at(-1)?.sum ?? 0;
  const ledger = emptyLedger();
  for (const item of site.items) {
    const sums = site.sums[item.id] ?? { amount: 0, tax: 0 };
    ledger.items[item.id] = { amount: sums.amount - last(item.cost_statistic), tax: sums.tax - last(item.tax_statistic) };
  }
  ledger.consumption = site.consumed - last(site.consumption_statistic);
  return ledger;
}
function changesWithinHour(known) {
  const last = known.at(-1);
  return last !== void 0 && Date.parse(last[1]) - Date.parse(last[0]) < HOUR_MS2;
}
function hourParts(site, ledger, used, known, from, to, now) {
  const slots = known.map(([start, end, prices]) => ({ start: Date.parse(start), end: Date.parse(end), prices })).filter((slot) => slot.start >= from && slot.end <= to);
  const rows = used.filter((row) => row.start >= from && row.start < to);
  const current = from <= now && now < to;
  if (slots[0]?.start !== from || slots.at(-1).end !== to || !rows.length && !current) {
    return void 0;
  }
  const amounts = slots.map(
    (slot) => rows.filter((row) => row.start >= slot.start && row.start < slot.end).reduce((sum2, row) => sum2 + Math.max(row.change ?? 0, 0), 0)
  );
  const consumed = amounts.reduce((sum2, amount) => sum2 + amount, 0);
  const even = amounts.map((amount, index) => consumed > 0 ? amount / consumed : index ? 0 : 1);
  const shares = (item) => {
    if (item.kind === "fixed_fee") {
      return even.map((_2, index) => index ? 0 : 1);
    }
    if (item.kind !== "sensor" || !(ledger.consumption > 0)) {
      return even;
    }
    const steady = site.items.filter((other) => other.element === item.element && other.kind === "constant").map((other) => ledger.items[other.id] ?? { amount: 0, tax: 0 }).reduce((sum2, amount) => sum2 + amount.amount + amount.tax, 0);
    const constant = steady / ledger.consumption * site.price_scale;
    const weights = slots.map((slot, index) => amounts[index] * ((slot.prices[item.element] ?? 0) - constant));
    const whole = weights.reduce((sum2, weight) => sum2 + weight, 0);
    const size = weights.reduce((sum2, weight) => sum2 + Math.abs(weight), 0);
    return Math.abs(whole) > 0.05 * size ? weights.map((weight) => weight / whole) : even;
  };
  const divided = [
    ...site.items.map((item) => ({ id: item.id, shares: shares(item) })),
    ...(site.removed ?? []).map((item) => ({ id: item.id, shares: even }))
  ];
  return slots.map((slot, index) => ({
    start: slot.start,
    end: slot.end,
    ledger: {
      items: Object.fromEntries(
        divided.map(({ id, shares: parts }) => {
          const amount = ledger.items[id] ?? { amount: 0, tax: 0 };
          return [id, { amount: amount.amount * parts[index], tax: amount.tax * parts[index] }];
        })
      ),
      consumption: ledger.consumption * even[index]
    },
    future: slot.start > now,
    current: slot.start <= now && now < slot.end
  }));
}
async function line(hass, cache, site, period, from, to, now, rows, unwritten, since) {
  const points = (found) => (found ?? []).filter((row) => row.start >= from && row.start < to).map((row) => ({ start: row.start, end: Math.min(row.end, now), amount: row.change ?? 0 }));
  if (period === "day" && site.meter) {
    const read2 = await cache.read(hass, now, [site.meter.entity], from, to, "5minute", ["change"]);
    const fine = points(read2[site.meter.entity]).filter((point) => point.start >= since);
    if (fine.length) {
      return fine;
    }
  }
  const coarse = points(rows[site.consumption_statistic]);
  if (unwritten > 0) {
    const start = periodStart(BUCKETS[period] === "day" ? "day" : "hour", now, hass.config?.time_zone);
    const last = coarse.at(-1);
    if (last && last.start === start) {
      last.amount += unwritten;
    } else if (now - start >= FIVE_MINUTES_MS) {
      coarse.push({ start, end: now, amount: unwritten });
    }
  }
  return coarse.map((point) => ({ ...point, start: Math.max(point.start, since) }));
}
function statisticIds(site) {
  const items = [...site.items, ...site.removed ?? []];
  return [...items.flatMap((item) => [item.cost_statistic, item.tax_statistic]), site.consumption_statistic];
}
function byHours(site, rows, prices, now, to, zone) {
  const usual = (id) => {
    const hours = new Array(24).fill(0);
    for (const row of rows[id] ?? []) {
      hours[hourOf(row.start, zone)] += (row.change ?? 0) / RATE_DAYS;
    }
    return hours;
  };
  const stretches2 = [];
  for (let start = now; start < to; ) {
    const end = Math.min(periodStart("hour", start, zone) + HOUR_MS2, to);
    stretches2.push({ start, end, hour: hourOf(start, zone), share: (end - start) / HOUR_MS2 });
    start = end;
  }
  const sum2 = (id) => {
    const hours = usual(id);
    return (known) => stretches2.reduce((total2, { start, end, hour, share }) => total2 + hours[hour] * (share - known(start, end)), 0);
  };
  const consumed = usual(site.consumption_statistic);
  const rest = emptyLedger();
  rest.consumption = sum2(site.consumption_statistic)(() => 0);
  for (const item of [...site.items, ...site.removed ?? []]) {
    if ("kind" in item && item.kind === "fixed_fee") {
      continue;
    }
    const slots = (prices[item.id] ?? []).map(([start, end, amount, tax]) => ({
      start: Date.parse(start),
      end: Date.parse(end),
      amount,
      tax
    }));
    const overlap = (slot, start, end) => Math.max(Math.min(slot.end, end) - Math.max(slot.start, start), 0) / HOUR_MS2;
    const known = (start, end) => slots.reduce((total2, slot) => total2 + overlap(slot, start, end), 0);
    const priced = (of) => stretches2.reduce(
      (total2, { start, end, hour }) => total2 + consumed[hour] * slots.reduce((cost, slot) => cost + slot[of] * overlap(slot, start, end), 0),
      0
    );
    rest.items[item.id] = {
      amount: sum2(item.cost_statistic)(known) + priced("amount"),
      tax: sum2(item.tax_statistic)(known) + priced("tax")
    };
  }
  return rest;
}
async function itemPrices(hass, entryId) {
  try {
    return await hass.callWS({ type: "utility_cost_tracker/item_prices", entry_id: entryId });
  } catch {
    return {};
  }
}
var PRICED = ["hour", "day", "week"];
async function loadView(hass, cache, site, entryId, period, offset, now, wants, known = []) {
  const zone = hass.config?.time_zone;
  const from = shift(period, periodStart(period, now, zone), offset, zone);
  const to = shift(period, from, 1, zone);
  const current = offset === 0;
  const since = site.since ? Date.parse(site.since) : now;
  const ids = statisticIds(site);
  const read2 = (start2, end, bucket, types = ["change"]) => cache.read(hass, now, ids, start2, end, bucket, types);
  const view = {
    period,
    from,
    to,
    current,
    ledger: emptyLedger(),
    elapsed: Math.min(Math.max((now - from) / (to - from), 0), 1),
    earlier: from > since
  };
  const part = PARTS[period];
  const counted = site.periods[period];
  const needsRows = !current || !counted || wants.chart && part !== void 0;
  const rows = needsRows ? await read2(from, to, BUCKETS[period], ["change", "sum"]) : {};
  const unwritten = current && needsRows ? running(site, rows, await read2(since, periodStart("hour", now, zone) + HOUR_MS2, "month", ["sum"])) : emptyLedger();
  if (current && counted) {
    view.ledger = { items: counted.items, consumption: counted.consumption };
  } else {
    view.ledger = add(ledgerOf(site, rows, from, to), unwritten);
  }
  if (wants.chart && part) {
    view.columns = [];
    const next = (start2) => shift(part, start2, 1, zone);
    for (let start2 = from; start2 < to; start2 = next(start2)) {
      const end = next(start2);
      const column = {
        start: start2,
        end,
        ledger: ledgerOf(site, rows, start2, end),
        future: start2 > now,
        current: start2 <= now && now < end,
        partial: start2 < since && since < end
      };
      if (column.current) {
        add(column.ledger, unwritten);
      }
      view.columns.push(column);
    }
    if (wants.line) {
      view.line = await line(hass, cache, site, period, from, to, now, rows, current ? unwritten.consumption : 0, since);
    }
  }
  if (wants.chart && period === "hour" && site.meter) {
    const entity = site.meter.entity;
    const used = (await cache.read(hass, now, [entity], from, to, "5minute", ["change"]))[entity] ?? [];
    view.columns = hourParts(site, view.ledger, used, known, from, to, now);
    if (wants.line && view.columns) {
      view.line = used.filter((row) => row.start >= from && row.start < to).map((row) => ({ start: row.start, end: Math.min(row.end, now), amount: row.change ?? 0 }));
    }
  }
  if (!wants.previous) {
    return view;
  }
  const previousFrom = shift(period, from, -1, zone);
  const cut = Math.min(shift(period, now, -1, zone), from);
  const splits = current && period !== "hour";
  if (previousFrom >= since) {
    const bucket = period === "hour" || period === "day" ? "hour" : "day";
    const previous = await read2(previousFrom, from, bucket);
    view.previous = ledgerOf(site, previous, previousFrom, from);
    if (current && period === "hour" && site.meter && view.columns) {
      const entity = site.meter.entity;
      const used = (await cache.read(hass, now, [entity], previousFrom, from, "5minute", ["change"]))[entity] ?? [];
      const parts = hourParts(site, view.previous, used, known, previousFrom, from, now);
      view.previousSame = parts?.reduce(
        (sum2, slot) => add(sum2, slot.ledger, Math.min(Math.max((cut - slot.start) / (slot.end - slot.start), 0), 1)),
        emptyLedger()
      );
    }
    if (splits && bucket === "hour") {
      view.previousSame = ledgerOf(site, previous, previousFrom, from, cut);
    } else if (splits) {
      const day = periodStart("day", cut, zone);
      const hours = await read2(day, shift("day", day, 1, zone), "hour");
      view.previousSame = add(ledgerOf(site, previous, previousFrom, day), ledgerOf(site, hours, day, from, cut));
    }
  }
  const today = periodStart("day", now, zone);
  const start = shift("day", today, -RATE_DAYS, zone);
  const prices = current && PRICED.includes(period) && start >= since ? await itemPrices(hass, entryId) : {};
  const ahead = Object.keys(prices).length > 0;
  if (current && (period === "hour" || period === "week" || period === "month" || ahead)) {
    if (start >= since && period === "hour") {
      view.rest = byHours(site, await read2(start, today, "hour"), prices, now, to, zone);
      view.rated = true;
    } else if (start >= since) {
      const days = ledgerOf(site, await read2(start, today, "day"), start, today);
      const toStart = Math.round((to - shift("day", today, 1, zone)) / DAY_MS);
      view.rest = atRate(site, days, (to - now) / (today - start), toStart / RATE_DAYS);
      view.rated = true;
      if (ahead) {
        const hours = byHours(site, await read2(start, today, "hour"), prices, now, to, zone);
        view.rest = { items: { ...view.rest.items, ...hours.items }, consumption: hours.consumption };
      }
    } else {
      const day = periodStart("day", since, zone);
      view.estimateFrom = shift("day", day < since ? shift("day", day, 1, zone) : day, RATE_DAYS, zone);
    }
  } else if (splits && cut < since) {
    view.estimateFrom = shift(period, since, 1, zone);
  } else if (splits) {
    const day = periodStart("day", cut, zone);
    const next = shift("day", day, 1, zone);
    const hours = await read2(day, next, "hour");
    view.rest = add(ledgerOf(site, hours, day, next), ledgerOf(site, hours, day, next, cut), -1);
    if (next < from) {
      add(view.rest, ledgerOf(site, await read2(next, from, "day"), next, from));
    }
  }
  return view;
}

// src/editor-parts.ts
function helperOf(text, name, title = "") {
  const key = `editor.${name}_helper`;
  const helper = text(key);
  return helper === key ? void 0 : helper.replace("{title}", () => title);
}
function dropdown(name, values, text) {
  return {
    name,
    required: true,
    selector: { select: { mode: "dropdown", options: values.map((value) => ({ value, label: text(`editor.${name}_${value}`) })) } }
  };
}
function layoutField(layouts, text) {
  return dropdown("layout", layouts, text);
}
function listRowsField(held) {
  return held ? [] : [{ name: "list_rows", selector: { number: { min: 1, max: 20, step: 1, mode: "box" } } }];
}
function shownField(offered, label) {
  return {
    name: "shown",
    selector: { select: { multiple: true, mode: "list", options: offered.map((value) => ({ value, label: label(value) })) } }
  };
}
var TYPING_MS = 350;
function typedOnly(after, before, texts) {
  const a3 = after ?? {};
  const b3 = before ?? {};
  const changed = [.../* @__PURE__ */ new Set([...Object.keys(a3), ...Object.keys(b3)])].filter((key) => JSON.stringify(a3[key]) !== JSON.stringify(b3[key]));
  return changed.length > 0 && changed.every((key) => texts.includes(key));
}
var Typing = class {
  constructor(host, send) {
    this.send = send;
    host.addEventListener("focusout", () => {
      if (this.pending !== void 0) this.now();
    });
  }
  /** A change made: a typed one waits, any other goes now. */
  changed(typed) {
    window.clearTimeout(this.pending);
    if (typed) this.pending = window.setTimeout(() => this.now(), TYPING_MS);
    else this.now();
  }
  now() {
    window.clearTimeout(this.pending);
    this.pending = void 0;
    this.send();
  }
};

// src/list-size.ts
var ROW_PX = 56;
var ROW_GAP_PX = 8;
var DEFAULT_LIST_ROWS = 4;
var REMOVED_OPTIONS = ["height_mode", "max_height", "row_step", "scroll_indicator"];
function removedOptions(config) {
  return REMOVED_OPTIONS.filter((name) => name in config);
}
function rowsHeight(rows) {
  return rows * (ROW_PX + ROW_GAP_PX) - ROW_GAP_PX;
}
function rowsOf(height) {
  return Math.max(1, Math.ceil((height + ROW_GAP_PX) / (ROW_PX + ROW_GAP_PX)));
}
function validRows(config, minRows) {
  const rows = config.rows;
  return rows === void 0 || rows === null || Number.isInteger(rows) && rows >= minRows;
}
function validHeight(config, minRows) {
  const height = config.height;
  return height === void 0 || height === null || typeof height === "number" && height >= rowsHeight(minRows);
}
function validListRows(config) {
  const rows = config.list_rows;
  return rows === void 0 || rows === null || Number.isInteger(rows) && rows >= 1;
}
function layoutRows(config) {
  return config.grid_options ? config.grid_options.rows : config.layout_options?.grid_rows;
}
function wholeRows(height) {
  return rowsHeight(rowsOf(height));
}
function listHeight(config) {
  return (config.list_rows ?? DEFAULT_LIST_ROWS) * (ROW_PX + ROW_GAP_PX);
}
function ownHeight(config) {
  if (typeof config.rows === "number") {
    return rowsHeight(config.rows);
  }
  return typeof config.height === "number" ? config.height : void 0;
}
function gridRows(config) {
  const height = ownHeight(config);
  return height === void 0 ? void 0 : rowsOf(height);
}
function heightStyle(config, layout) {
  if (layout === "grid" && typeof layoutRows(config) === "number") {
    return "height: 100%";
  }
  const height = ownHeight(config);
  return height === void 0 ? "" : `height: ${height}px`;
}
function filledHeights(rest, list, most) {
  const content = rest + Math.min(list, most);
  const card = wholeRows(content - 0.01);
  return list > most ? { card, list: most + card - content } : { card };
}

// src/localize/languages/en.json
var en_default = {
  common: {
    name: "Utility cost",
    description: "A site's costs from the Utility cost tracker integration",
    invalid_configuration: "Invalid configuration",
    invalid_period: "Invalid period. It must be hour, day, week, month or year.",
    invalid_tax: "Invalid tax. It must be included, separate or none.",
    invalid_lines: "Invalid lines. It must be all, picked or none.",
    invalid_soft_max: "Invalid soft max. consumption_soft_max and cost_soft_max must be positive numbers.",
    no_site: "Select a site in the card's settings",
    not_found: "Site not found",
    unavailable: "The site's costs are not available right now",
    price_name: "Utility price",
    price_description: "A site's prices by the hour from the Utility cost tracker integration, with what is predicted of them",
    invalid_hours: "Invalid hours. hours_past and hours_future must be zero or positive numbers.",
    invalid_color_by: "Invalid color_by. It must be elements or thresholds.",
    invalid_thresholds: "Invalid thresholds. It must be a list, each with a value and a color.",
    no_prices: "The site's prices are not available right now",
    no_price_sensor: "The selected site has no price sensor",
    invalid_scope: "Invalid scope. It must be all or changing.",
    invalid_prediction_days: "Invalid prediction_days. It must be a positive whole number.",
    invalid_price_soft_max: "Invalid price_soft_max. It must be a positive number.",
    invalid_prediction_start: "Invalid prediction_start. It must be known_end, now or chart_end.",
    removed_options: "These options are no longer used, {options}. Remove them. The README's upgrade section has more.",
    invalid_option: "Unknown value in {options}",
    invalid_size: "Invalid height. rows must be a whole number of at least {options}, height at least as many pixels, and list_rows a positive whole number.",
    invalid_stretch: "Invalid stretch_minutes. The README lists the lengths it can have."
  },
  periods: {
    hour: "Hour",
    day: "Day",
    week: "Week",
    month: "Month",
    year: "Year"
  },
  estimate: {
    hour: "Estimate for the whole hour",
    day: "Estimate for the whole day",
    week: "Estimate for the whole week",
    month: "Estimate for the whole month",
    year: "Estimate for the whole year"
  },
  same: {
    hour: "Last hour by this point",
    day: "Yesterday by this time",
    week: "Last week by this time",
    month: "Last month by this time",
    year: "Last year by this time"
  },
  whole: {
    hour: "The whole last hour",
    day: "The whole of yesterday",
    week: "The whole last week",
    month: "The whole last month",
    year: "The whole last year"
  },
  previous: {
    hour: "The hour before",
    day: "The day before",
    week: "The week before",
    month: "The month before",
    year: "The year before"
  },
  card: {
    close: "Close",
    sold: "sold",
    sold_total: "Sold",
    costs: "costs {amount}",
    income: "income {amount}",
    now: "now {price}",
    today: "Today",
    yesterday: "Yesterday",
    week: "Week {number}",
    earlier: "Earlier period",
    later: "Later period",
    average_short: "avg. {price}",
    estimate_from: "The estimate shows from {date}",
    estimate_short: "estimate {amount}",
    rest: "The rest as in the previous period",
    rest_rate: "The rest by the last {days} days",
    no_change: "\xB1 0 %",
    includes_fees: "incl. fixed fees {amount}",
    before_tax: "Before tax",
    tax: "Tax",
    tax_rate: "Tax {rate} %",
    total: "Total",
    removed: "Removed items",
    used: "Consumption",
    total_before_tax: "Total before tax",
    of_which_tax: "of which tax",
    share: "Shares of the total",
    chart: "Cost over the period",
    cheapest: "Cheapest {length}",
    mean: "Average",
    dearest: "Most expensive {length}",
    miss: "off by {price} on average",
    predicted: "Predicted",
    predicted_legend: "prediction",
    difference: "Difference",
    prediction: "Prediction",
    price_chart: "Prices",
    prediction_chart: "Predicted prices",
    prices_ended: "Known prices ended on {time}",
    sale: "selling now {price}",
    progress: "{spent} % of the estimate used, {elapsed} % of the period passed",
    no_parts: "There is no finer history of this hour",
    average_price: "Average price",
    open_again: "Press again to open",
    whole_price: "Total price",
    median: "Median",
    until: "until {time}",
    length: "Length to look for",
    shorter: "Shorter",
    longer: "Longer",
    hours: "{number} h",
    minutes: "{number} min",
    no_prediction: "The prediction is not available right now",
    previous_used: "Consumption then",
    previous_sold: "Sold then",
    previous_price: "Average price then"
  },
  editor: {
    site: "Site",
    title: "Title",
    title_helper: "Left empty, the title shown is the site's name. If a space is set as its content, the title is hidden.",
    period: "Period shown first",
    period_helper: "The month when left empty, or the site's longest period when it doesn't follow months",
    show_price: "Price now",
    show_periods: "Period switch",
    show_earlier: "Earlier periods",
    show_consumption: "Consumption and average price",
    show_estimate: "Estimate and the previous period",
    show_chart: "Chart",
    show_usage: "Consumption as a line in the chart",
    show_share: "Share bar",
    show_bill: "Bill",
    show_legend: "Legend, when the bill is off",
    tax: "Tax",
    tax_included: "In the prices",
    tax_separate: "On a row of its own",
    tax_none: "Left out",
    positive: "Shown as positive",
    positive_helper: "The other side is subtracted from the total and drawn under zero in the chart",
    positive_costs: "Costs",
    positive_income: "Income",
    consumption_soft_max: "Consumption scale at least",
    consumption_soft_max_helper: "Per hour, in kW for energy in kWh. Higher use grows the scale.",
    cost_soft_max: "Cost scale at least",
    cost_soft_max_helper: "Per hour. A bar an hour long gets this as it is, a day long 24 times this and a month long 730 times. Higher costs grow the scale.",
    lines: "The bill's lines",
    lines_all: "All",
    lines_picked: "Only the picked ones",
    lines_none: "None",
    hidden_elements: "Hidden elements",
    hidden_elements_helper: "A hidden element is left out of the total, the chart and the estimate too",
    picked_items: "Picked lines",
    picked_items_helper: "A picked line gets a colour of its own in the legend, the bars and the share bar",
    colors: "Element colours",
    show_current: "Current price",
    show_split: "Current price by element",
    show_match: "How the prediction matched",
    show_prediction: "Prediction chart",
    show_price_legend: "Legend",
    hours_past: "Hours past",
    hours_future: "Hours ahead",
    hours_future_helper: "The cheapest and most expensive time, the average and the median are from these hours too",
    color_by: "Bar colours",
    color_by_elements: "By element",
    color_by_thresholds: "By price",
    thresholds: "Price thresholds",
    thresholds_helper: "A bar takes the colour of the highest threshold its price reaches",
    threshold_value: "Price from",
    threshold_color: "Colour",
    split_thresholds: "Split by element",
    split_thresholds_helper: "The elements are shades of the threshold's colour",
    show_toggle: "Switch between the total and the changing price",
    scope: "Show first",
    scope_helper: "Without the switch, it is what the card always shows",
    scope_all: "Total",
    scope_changing: "Changing price only",
    threshold_element: "Price the thresholds apply to",
    threshold_element_helper: "Leave it empty to use the total",
    grey_others: "Other elements in grey",
    grey_others_helper: "Only the element the thresholds apply to has their colour. With the total, it is the changing price.",
    prediction_days: "Days of prediction at most",
    prediction_days_helper: "Leave it empty to show the whole prediction",
    price_soft_max: "Price scale at least",
    price_soft_max_helper: "Keeps low prices low in the charts. Higher prices grow the scale.",
    prediction_start: "Prediction starts",
    prediction_start_known_end: "From the end of known prices",
    prediction_start_now: "From the current time",
    prediction_start_chart_end: "From the end of the price chart",
    show_known_prices: "Show the known prices in the prediction chart",
    show_known_prices_helper: "Otherwise what was predicted of them is shown",
    layout: "Layout",
    layout_full: "Full",
    layout_compact: "Compact",
    layout_line: "Line",
    icon_mode: "Icon",
    icon_mode_auto: "Automatic",
    icon_mode_custom: "Custom",
    icon: "Custom icon",
    icon_helper: "Left empty, no icon is shown",
    icon_color: "Colour the icon by state",
    icon_color_helper: "The icon takes the colour of the threshold the current price reaches",
    shown: "Details shown",
    chart_rows: "Height of the chart, in rows",
    chart_rows_helper: "Rows mean the rows of a sections view",
    prediction_rows: "Height of the prediction chart, in rows",
    list_rows: "Greatest height of the bill, in rows",
    list_rows_helper: "Rows mean the rows of a sections view. A bill longer than this scrolls.",
    show_stepper: "Choice of the length to look for",
    show_cheapest: "Cheapest time",
    show_mean: "Average",
    show_median: "Median",
    show_dearest: "Most expensive time",
    stretch_minutes: "Length of the cheapest and most expensive time",
    stretch_minutes_helper: "The length shown first, when it can be changed in the card",
    show_partial: "Incomplete periods at the chart's start",
    show_partial_helper: "When this is off, the card leaves out the incomplete periods that form when the integration is first taken into use"
  }
};

// src/localize/languages/fi.json
var fi_default = {
  common: {
    name: "K\xE4ytt\xF6kulut",
    description: "Kohteen kulut Utility cost tracker -integraatiosta",
    invalid_configuration: "Virheellinen konfiguraatio",
    invalid_period: "Virheellinen period. Sen on oltava hour, day, week, month tai year.",
    invalid_tax: "Virheellinen tax. Sen on oltava included, separate tai none.",
    invalid_lines: "Virheellinen lines. Sen on oltava all, picked tai none.",
    invalid_soft_max: "Virheellinen asteikon v\xE4himm\xE4iskorkeus. Arvojen consumption_soft_max ja cost_soft_max on oltava positiivisia lukuja.",
    no_site: "Valitse kohde kortin asetuksista",
    not_found: "Kohdetta ei l\xF6ydy",
    unavailable: "Kohteen kulut eiv\xE4t ole juuri nyt saatavilla",
    price_name: "K\xE4ytt\xF6hinnat",
    price_description: "Kohteen hinnat tunneittain Utility cost tracker -integraatiosta ja niiden ennuste",
    invalid_hours: "Virheelliset tunnit. Arvojen hours_past ja hours_future on oltava nolla tai positiivisia lukuja.",
    invalid_color_by: "Virheellinen color_by. Sen on oltava elements tai thresholds.",
    invalid_thresholds: "Virheellinen thresholds. Sen on oltava luettelo, jonka jokaisella rivill\xE4 on value ja color.",
    no_prices: "Kohteen hinnat eiv\xE4t ole juuri nyt saatavilla",
    no_price_sensor: "Valitulla kohteella ei ole hinta-anturia",
    invalid_scope: "Virheellinen scope. Sen on oltava all tai changing.",
    invalid_prediction_days: "Virheellinen prediction_days. Sen on oltava positiivinen kokonaisluku.",
    invalid_price_soft_max: "Virheellinen price_soft_max. Sen on oltava positiivinen luku.",
    invalid_prediction_start: "Virheellinen prediction_start. Sen on oltava known_end, now tai chart_end.",
    removed_options: "N\xE4m\xE4 asetukset eiv\xE4t ole en\xE4\xE4 k\xE4yt\xF6ss\xE4, {options}. Poista ne. Lis\xE4tietoja README:n p\xE4ivitysosiosta.",
    invalid_option: "Tuntematon arvo asetuksessa {options}",
    invalid_size: "Virheellinen korkeus. Arvon rows on oltava kokonaisluku ja v\xE4hint\xE4\xE4n {options}, arvon height v\xE4hint\xE4\xE4n yht\xE4 monta rivi\xE4 pikselein\xE4 ja arvon list_rows positiivinen kokonaisluku.",
    invalid_stretch: "Virheellinen stretch_minutes. Mahdolliset pituudet ovat README:ss\xE4."
  },
  periods: {
    hour: "Tunti",
    day: "P\xE4iv\xE4",
    week: "Viikko",
    month: "Kuukausi",
    year: "Vuosi"
  },
  estimate: {
    hour: "Arvio koko tunnille",
    day: "Arvio koko p\xE4iv\xE4lle",
    week: "Arvio koko viikolle",
    month: "Arvio koko kuukaudelle",
    year: "Arvio koko vuodelle"
  },
  same: {
    hour: "Edellinen tunti samaan aikaan",
    day: "Eilen samaan aikaan",
    week: "Viime viikolla samaan aikaan",
    month: "Viime kuussa samaan aikaan",
    year: "Viime vuonna samaan aikaan"
  },
  whole: {
    hour: "Edellinen tunti",
    day: "Eilen koko p\xE4iv\xE4",
    week: "Viime viikko",
    month: "Viime kuukausi",
    year: "Viime vuosi"
  },
  previous: {
    hour: "Edellinen tunti",
    day: "Edellinen p\xE4iv\xE4",
    week: "Edellinen viikko",
    month: "Edellinen kuukausi",
    year: "Edellinen vuosi"
  },
  card: {
    close: "Sulje",
    sold: "myyty",
    sold_total: "Myyty",
    costs: "kulut {amount}",
    income: "tulot {amount}",
    now: "nyt {price}",
    today: "T\xE4n\xE4\xE4n",
    yesterday: "Eilen",
    week: "Viikko {number}",
    earlier: "Aiempi jakso",
    later: "My\xF6hempi jakso",
    average_short: "ka. {price}",
    estimate_from: "Arvio n\xE4kyy {date} alkaen",
    estimate_short: "arvio {amount}",
    rest: "Loppu kuten edellisess\xE4 jaksossa",
    rest_rate: "Loppuosa viimeisen {days} p\xE4iv\xE4n perusteella",
    no_change: "\xB1 0 %",
    includes_fees: "sis. kiinte\xE4t maksut {amount}",
    before_tax: "Veroton",
    tax: "Vero",
    tax_rate: "Vero {rate} %",
    total: "Yhteens\xE4",
    removed: "Poistetut rivit",
    used: "Kulutus",
    total_before_tax: "Yhteens\xE4, veroton",
    of_which_tax: "josta veroa",
    share: "Osuudet summasta",
    chart: "Kulut jakson aikana",
    cheapest: "Halvin {length}",
    mean: "Keskiarvo",
    dearest: "Kallein {length}",
    miss: "poikennut keskim\xE4\xE4rin {price}",
    predicted: "Ennustettu",
    predicted_legend: "ennuste",
    difference: "Ero",
    prediction: "Ennuste",
    price_chart: "Hinnat",
    prediction_chart: "Ennustetut hinnat",
    prices_ended: "Tiedossa olevat hinnat loppuivat {time}",
    sale: "myynti nyt {price}",
    progress: "Arviosta k\xE4ytetty {spent} %, jaksosta kulunut {elapsed} %",
    no_parts: "T\xE4st\xE4 tunnista ei ole tarkempaa historiaa",
    average_price: "Keskihinta",
    open_again: "Avaa painamalla uudelleen",
    whole_price: "Kokonaishinta",
    median: "Mediaani",
    until: "{time} asti",
    length: "Etsitt\xE4v\xE4n jakson pituus",
    shorter: "Lyhyempi",
    longer: "Pidempi",
    hours: "{number} h",
    minutes: "{number} min",
    no_prediction: "Ennuste ei ole juuri nyt saatavilla",
    previous_used: "Edellisen kulutus",
    previous_sold: "Edellisen myynti",
    previous_price: "Edellisen keskihinta"
  },
  editor: {
    site: "Kohde",
    title: "Otsikko",
    title_helper: "Tyhj\xE4ksi j\xE4tettyn\xE4 otsikkona n\xE4ytet\xE4\xE4n kohteen nimi. Jos sis\xE4ll\xF6ksi asetetaan v\xE4lily\xF6nti, otsikko piilotetaan.",
    period: "Ensin n\xE4ytett\xE4v\xE4 jakso",
    period_helper: "Tyhj\xE4n\xE4 kuukausi, tai kohteen pisin jakso, jos se ei seuraa kuukausia",
    show_price: "Hinta nyt",
    show_periods: "Jakson valinta",
    show_earlier: "Aiemmat jaksot",
    show_consumption: "Kulutus ja keskihinta",
    show_estimate: "Arvio ja edellinen jakso",
    show_chart: "Kaavio",
    show_usage: "Kulutus viivana kaaviossa",
    show_share: "Osuuspalkki",
    show_bill: "Lasku",
    show_legend: "Selite, kun lasku ei ole n\xE4kyviss\xE4",
    tax: "Verot",
    tax_included: "Hinnoissa",
    tax_separate: "Omalla rivill\xE4\xE4n",
    tax_none: "Ei veroja",
    positive: "Positiivisena n\xE4ytet\xE4\xE4n",
    positive_helper: "Toinen puoli v\xE4hennet\xE4\xE4n summasta ja piirret\xE4\xE4n kaavioon nollan alle",
    positive_costs: "Kulut",
    positive_income: "Tulot",
    consumption_soft_max: "Kulutuksen asteikko v\xE4hint\xE4\xE4n",
    consumption_soft_max_helper: "Tunnissa, kWh-energialle kW. Suurempi kulutus kasvattaa asteikkoa.",
    cost_soft_max: "Kustannusten asteikko v\xE4hint\xE4\xE4n",
    cost_soft_max_helper: "Tunnissa. Tunnin pylv\xE4s saa t\xE4m\xE4n sellaisenaan, vuorokauden pylv\xE4s 24-kertaisena ja kuukauden pylv\xE4s 730-kertaisena. Suuremmat kulut kasvattavat asteikkoa.",
    lines: "Laskun rivit",
    lines_all: "Kaikki",
    lines_picked: "Vain eritellyt",
    lines_none: "Ei rivej\xE4",
    hidden_elements: "Piilotetut osat",
    hidden_elements_helper: "Piilotettu osa j\xE4\xE4 pois my\xF6s summasta, kaaviosta ja arviosta",
    picked_items: "Eritellyt rivit",
    picked_items_helper: "Eritelty rivi saa oman v\xE4rins\xE4 selitteeseen, pylv\xE4isiin ja osuuspalkkiin",
    colors: "Osien v\xE4rit",
    show_current: "Hinta nyt",
    show_split: "Hinta nyt osien mukaan",
    show_match: "Ennusteen osuvuus",
    show_prediction: "Ennustekaavio",
    show_price_legend: "Selite",
    hours_past: "Tunteja taaksep\xE4in",
    hours_future: "Tunteja eteenp\xE4in",
    hours_future_helper: "My\xF6s halvin ja kallein jakso, keskiarvo ja mediaani lasketaan n\xE4ist\xE4 tunneista",
    color_by: "Pylv\xE4iden v\xE4rit",
    color_by_elements: "Osien mukaan",
    color_by_thresholds: "Hinnan mukaan",
    thresholds: "Hintarajat",
    thresholds_helper: "Pylv\xE4s saa korkeimman hintansa saavuttaman rajan v\xE4rin",
    threshold_value: "Hinta v\xE4hint\xE4\xE4n",
    threshold_color: "V\xE4ri",
    split_thresholds: "Jaa osiin",
    split_thresholds_helper: "Osat ovat rajan v\xE4rin s\xE4vyj\xE4",
    show_toggle: "Valinta kokonaishinnan ja muuttuvan hinnan v\xE4lill\xE4",
    scope: "Ensin n\xE4ytett\xE4v\xE4 hinta",
    scope_helper: "Ilman valintaa kortti n\xE4ytt\xE4\xE4 aina t\xE4m\xE4n",
    scope_all: "Kokonaishinta",
    scope_changing: "Vain muuttuva hinta",
    threshold_element: "Hinta, jota rajat koskevat",
    threshold_element_helper: "Tyhj\xE4n\xE4 rajat koskevat kokonaishintaa",
    grey_others: "Muut osat harmaina",
    grey_others_helper: "Vain osa, jota rajat koskevat, saa rajan v\xE4rin. Kokonaishinnalla se on muuttuva hinta.",
    prediction_days: "Ennustetta enint\xE4\xE4n (p\xE4iv\xE4\xE4)",
    prediction_days_helper: "Tyhj\xE4n\xE4 n\xE4ytet\xE4\xE4n koko ennuste",
    price_soft_max: "Hinnan asteikko v\xE4hint\xE4\xE4n",
    price_soft_max_helper: "Pit\xE4\xE4 halvat hinnat matalina kaavioissa. Kalliimmat hinnat kasvattavat asteikkoa.",
    prediction_start: "Ennusteen alku",
    prediction_start_known_end: "Tiedossa olevien hintojen lopusta",
    prediction_start_now: "Nykyhetkest\xE4",
    prediction_start_chart_end: "Hintakaavion lopusta",
    show_known_prices: "N\xE4yt\xE4 tiedossa olevat hinnat ennustekaaviossa",
    show_known_prices_helper: "Muuten niiden kohdalla n\xE4ytet\xE4\xE4n, mit\xE4 niist\xE4 ennustettiin",
    layout: "Asettelu",
    layout_full: "T\xE4ysi",
    layout_compact: "Tiivis",
    layout_line: "Rivi",
    icon_mode: "Kuvake",
    icon_mode_auto: "Automaattinen",
    icon_mode_custom: "Oma",
    icon: "Oma kuvake",
    icon_helper: "Tyhj\xE4ksi j\xE4tettyn\xE4 kuvaketta ei n\xE4ytet\xE4",
    icon_color: "V\xE4rit\xE4 kuvake tilan mukaan",
    icon_color_helper: "Kuvake saa sen hintarajan v\xE4rin, jonka nykyinen hinta saavuttaa",
    shown: "N\xE4ytett\xE4v\xE4t tiedot",
    chart_rows: "Kaavion korkeus rivein\xE4",
    chart_rows_helper: "Riveill\xE4 tarkoitetaan osiot-n\xE4kym\xE4n rivej\xE4",
    prediction_rows: "Ennustekaavion korkeus rivein\xE4",
    list_rows: "Laskun suurin korkeus rivein\xE4",
    list_rows_helper: "Riveill\xE4 tarkoitetaan osiot-n\xE4kym\xE4n rivej\xE4. T\xE4t\xE4 pidempi lasku vierii.",
    show_stepper: "Etsitt\xE4v\xE4n jakson pituuden valinta",
    show_cheapest: "Halvin jakso",
    show_mean: "Keskiarvo",
    show_median: "Mediaani",
    show_dearest: "Kallein jakso",
    stretch_minutes: "Halvimman ja kalleimman jakson pituus",
    stretch_minutes_helper: "Ensin n\xE4ytett\xE4v\xE4 pituus, jos sit\xE4 voi vaihtaa kortissa",
    show_partial: "Vajaat jaksot kaavion alussa",
    show_partial_helper: "Jos asetus on pois p\xE4\xE4lt\xE4, kortilla ei n\xE4ytet\xE4 vajaita jaksoja, joita muodostuu, kun integraatio otetaan ensimm\xE4isen kerran k\xE4ytt\xF6\xF6n"
  }
};

// src/localize/localize.ts
var FILES = { "./languages/en.json": en_default, "./languages/fi.json": fi_default };
var LANGUAGES = Object.fromEntries(
  Object.entries(FILES).map(([path, table]) => [path.replace(/^.*\/|\.json$/g, "").toLowerCase(), table])
);
var LANGUAGE_CODES = Object.keys(LANGUAGES).sort();
function translate(language, key) {
  for (const code of languageCodes(language)) {
    const text = read(LANGUAGES[code], key);
    if (text !== void 0) {
      return text;
    }
  }
  return read(LANGUAGES.en, key) ?? key;
}
function languageCodes(language) {
  const tag = (language ?? "en").trim().toLowerCase().replace(/_/g, "-");
  const base = tag.split("-")[0];
  return tag === base ? [base] : [tag, base];
}
function read(table, key) {
  let value = table;
  for (const part of key.split(".")) {
    if (value === null || typeof value !== "object") {
      return void 0;
    }
    value = value[part];
  }
  return typeof value === "string" ? value : void 0;
}
function browserLanguage() {
  return document.documentElement.lang || navigator.language || "en";
}

// src/types.ts
var ICON_MODES = ["auto", "custom"];
function iconModeOf(config) {
  return config?.icon_mode ?? (config?.icon?.trim() ? "custom" : "auto");
}
var COST_LAYOUTS = ["full", "compact", "line"];
var TAX_MODES = ["included", "separate", "none"];
var POSITIVES = ["costs", "income"];
var LINES = ["all", "picked", "none"];
var PARTS_SHOWN = {
  show_price: true,
  show_periods: true,
  show_earlier: true,
  show_consumption: true,
  show_estimate: true,
  show_chart: true,
  show_usage: true,
  show_partial: true,
  show_share: true,
  show_bill: true,
  show_legend: true
};
var LAYOUT_PARTS = {
  full: [
    "show_price",
    "show_periods",
    "show_earlier",
    "show_consumption",
    "show_estimate",
    "show_share",
    "show_chart",
    "show_bill",
    "show_legend"
  ],
  compact: ["show_consumption", "show_estimate", "show_share", "show_chart", "show_legend"],
  line: ["show_consumption", "show_estimate"]
};
var SOFT_MAXES = ["consumption_soft_max", "cost_soft_max"];
function shows(config, part) {
  const offered = LAYOUT_PARTS[config?.layout ?? "full"];
  const placed = part === "show_usage" || part === "show_partial" ? offered.includes("show_chart") : offered.includes(part);
  return placed && (config?.[part] ?? PARTS_SHOWN[part]);
}

// src/site-editor.ts
function siteFields(config, text, colored = false) {
  const custom = iconModeOf(config) === "custom";
  return [
    { name: "title", selector: { text: {} } },
    dropdown("icon_mode", ICON_MODES, text),
    ...custom ? [{ name: "icon", selector: { icon: {} } }] : [],
    ...colored && (!custom || config.icon?.trim()) ? [{ name: "icon_color", selector: { boolean: {} } }] : [],
    { name: "site", required: true, selector: { config_entry: { integration: DOMAIN } } }
  ];
}
function numberField(name, min, max, step = 1, unit) {
  return { name, selector: { number: { min, ...max === void 0 ? {} : { max }, step, mode: "box", unit_of_measurement: unit } } };
}
function colorFields(site, elements, text) {
  return {
    // Not flattened, so the colours are an object by the elements' ids.
    name: "colors",
    type: "expandable",
    title: text("editor.colors"),
    schema: elements.map((element) => ({
      name: element.id,
      label: element.name,
      selector: {
        ui_color: {
          default_color: element.income ? INCOME_COLOR_NAME : ELEMENT_COLOR_NAMES[colorPlace(site, element) % ELEMENT_COLOR_NAMES.length]
        }
      }
    }))
  };
}
function partsFromTicks(config, offered) {
  const ticked = config.shown;
  delete config.shown;
  if (ticked) {
    offered.forEach((part) => config[part] = ticked.includes(part));
  }
}
function tidy(config, defaults) {
  const colors = Object.entries(config.colors ?? {}).filter(
    ([, color]) => color && color !== "default"
  );
  config.colors = colors.length ? Object.fromEntries(colors) : void 0;
  if (config.icon_mode === "auto") {
    delete config.icon;
  }
  for (const [key, value] of Object.entries(config)) {
    const empty = value === void 0 || value === null || value === "" || Array.isArray(value) && !value.length;
    if (empty || defaults[key] === value) {
      delete config[key];
    }
  }
}
var SiteEditor = class extends i4 {
  constructor() {
    super(...arguments);
    this.config = {};
    this.typing = new Typing(this, () => this.send());
  }
  setConfig(config) {
    this.config = { ...config };
  }
  willUpdate(changed) {
    if (changed.has("config") || changed.has("hass")) {
      this.readSite();
    }
  }
  render() {
    if (!this.hass) {
      return A;
    }
    const text = (key) => this.text(key);
    return b2`
            <ha-form
                .hass=${this.hass}
                .data=${this.data()}
                .schema=${this.schema(text)}
                .computeLabel=${(entry) => entry.label ?? this.text(`editor.${entry.name}`)}
                .computeHelper=${(entry) => helperOf(text, entry.name)}
                @value-changed=${this.valueChanged}
            ></ha-form>
        `;
  }
  readSite() {
    const entry = this.config.site;
    if (!this.hass?.callWS || entry === this.asked) {
      return;
    }
    this.asked = entry;
    this.site = void 0;
    if (!entry) {
      return;
    }
    this.hass.callWS({ type: `${DOMAIN}/site`, entry_id: entry }).then((site) => {
      if (this.asked === entry) {
        this.site = site;
      }
    }).catch(() => {
    });
  }
  valueChanged(event) {
    event.stopPropagation();
    const config = this.configFrom({ ...event.detail.value });
    const typed = typedOnly(config, this.config, this.typed);
    this.config = config;
    this.typing.changed(typed);
  }
  send() {
    this.dispatchEvent(new CustomEvent("config-changed", { detail: { config: this.config }, bubbles: true, composed: true }));
  }
  text(key) {
    return translate(this.hass?.locale?.language ?? this.hass?.language ?? browserLanguage(), key);
  }
};
__decorateClass([
  n4({ attribute: false })
], SiteEditor.prototype, "hass", 2);
__decorateClass([
  r5()
], SiteEditor.prototype, "config", 2);
__decorateClass([
  r5()
], SiteEditor.prototype, "site", 2);

// src/price-types.ts
var PRICE_LAYOUTS = ["full", "line"];
var PRICE_PARTS = [
  "show_toggle",
  "show_current",
  "show_split",
  "show_chart",
  "show_match",
  "show_stepper",
  "show_cheapest",
  "show_mean",
  "show_median",
  "show_dearest",
  "show_prediction",
  "show_price_legend"
];
var TILES = ["cheapest", "mean", "median", "dearest"];
function tilesOf(config) {
  return TILES.filter((tile) => showsPart(config, `show_${tile}`));
}
var COLOR_BY = ["elements", "thresholds"];
var SCOPES = ["all", "changing"];
var PREDICTION_STARTS = ["known_end", "now", "chart_end"];
var DEFAULT_HOURS_PAST = 6;
var DEFAULT_HOURS_FUTURE = 24;
var DEFAULT_STRETCH = 60;
function showsCharts(config) {
  return showsPart(config, "show_chart") || showsPart(config, "show_prediction");
}
function predictionStart(config) {
  const start = config.prediction_start ?? "chart_end";
  return start === "chart_end" && !showsPart(config, "show_chart") ? "known_end" : start;
}
function splitsBars(config) {
  return config?.color_by !== "thresholds" || Boolean(config.split_thresholds);
}
function showsSplit(config) {
  return showsPart(config, "show_split") && (!showsCharts(config) || splitsBars(config));
}
function showsPart(config, part) {
  return config?.[part] ?? part !== "show_median";
}

// src/size.ts
var ROW_STEP_PX = 64;
var ROW_GAP_PX2 = 8;
var PART_GAP = 12;
var EDGES = 2 * 16 + 2 * 1;
var HEADER = 32;
var SUB = 14;
var SEGMENTS = 28;
var TOTAL = 50;
var FACTS = 16;
var ESTIMATE = 90;
var SHARE = 8;
var AGAINST = 8;
var CHART_HEADING = 18;
var STEPPER = 28;
var TILE = 78;
var TILE_GAP = 8;
var LIST_LEAST = 48;
var LINE_GIVES = 3;
function tightened(content, room, lines) {
  const each = Math.max(content - room, 0) / lines;
  return each <= LINE_GIVES ? Math.ceil(each * 32) / 32 : 0;
}
var LINE_GROWS = 16;
var GAP_GROWS = 12;
function spread(spare, lines, gaps) {
  const line2 = lines ? Math.floor(Math.min(Math.max(spare, 0) / lines, LINE_GROWS) * 32) / 32 : 0;
  const left = Math.max(spare, 0) - line2 * lines;
  return { line: line2, gap: gaps ? Math.min(left / gaps, GAP_GROWS) : 0 };
}
var CHART_ROWS = [1, 2, 3, 4];
var DEFAULT_CHART_ROWS = 2;
var DEFAULT_COST_ROWS = 3;
var PREDICTION_ROWS = [2, 3, 4];
var DEFAULT_PREDICTION_ROWS = 2;
function chartHeight(rows) {
  return rows * ROW_STEP_PX - PART_GAP;
}
function defaultCostRows(config) {
  return config.layout === "compact" ? DEFAULT_CHART_ROWS : DEFAULT_COST_ROWS;
}
var DEFAULT_PRICE_ROWS = DEFAULT_CHART_ROWS;
function costParts(config, sides, fill) {
  const chart = shows(config, "show_chart") ? [chartHeight(fill === "least" ? CHART_ROWS[0] : config.chart_rows ?? defaultCostRows(config))] : [];
  const share = shows(config, "show_share") ? [SHARE + (sides ? AGAINST : 0)] : [];
  if (config.layout === "compact") {
    return [HEADER + SUB, ...share, ...chart];
  }
  return [
    HEADER,
    ...shows(config, "show_periods") ? [SEGMENTS] : [],
    TOTAL + (shows(config, "show_consumption") ? FACTS : 0) + (sides ? FACTS : 0),
    ...shows(config, "show_estimate") ? [ESTIMATE] : [],
    ...share,
    ...chart
  ];
}
function priceParts(config, site, fill) {
  const tiles = Math.ceil(tilesOf(config).length / 2);
  const rows = (set, options, preferred) => chartHeight(fill === "least" ? options[0] : set ?? preferred);
  const prediction = showsPart(config, "show_prediction") && site.predicted;
  return [
    HEADER + SUB,
    ...showsPart(config, "show_toggle") && site.both ? [SEGMENTS] : [],
    ...showsPart(config, "show_chart") ? [rows(config.chart_rows, CHART_ROWS, DEFAULT_PRICE_ROWS)] : [],
    ...hasStepper(config) ? [STEPPER] : [],
    // Counted two to a row, as on a narrow card. A wider one has them in one, and its charts are so much higher.
    ...tiles ? [tiles * TILE + (tiles - 1) * TILE_GAP] : [],
    ...prediction ? [rows(config.prediction_rows, PREDICTION_ROWS, DEFAULT_PREDICTION_ROWS)] : []
  ];
}
function hasStepper(config) {
  return showsPart(config, "show_stepper") && (showsPart(config, "show_cheapest") || showsPart(config, "show_dearest"));
}
var sum = (parts) => EDGES + parts.reduce((total2, part) => total2 + part, 0) + PART_GAP * Math.max(parts.length - 1, 0);
function costHeight(config, sides, list, fill = "preferred") {
  return sum(costParts(config, sides, fill)) + (list ? PART_GAP : 0);
}
function priceHeight(config, site, fill = "preferred") {
  return sum(priceParts(config, site, fill));
}
function rowsFor(pixels) {
  return Math.max(1, Math.ceil((pixels + ROW_GAP_PX2) / ROW_STEP_PX - 1e-9));
}
function wholeRowsFor(pixels) {
  return rowsHeight(rowsFor(pixels));
}
function validChartRows(rows, options) {
  return rows === void 0 || rows === null || options.includes(rows);
}

// src/editor.ts
var DEFAULTS = { ...PARTS_SHOWN, layout: "full", icon_mode: "auto", tax: "included", lines: "all" };
var UtilityCostCardEditor = class extends SiteEditor {
  constructor() {
    super(...arguments);
    this.typed = ["title", "chart_rows", "list_rows", ...SOFT_MAXES];
  }
  data() {
    const config = this.config;
    return {
      ...DEFAULTS,
      positive: this.site ? defaultPositive(this.site) : "costs",
      chart_rows: defaultCostRows(config),
      ...config,
      icon_mode: iconModeOf(config),
      shown: LAYOUT_PARTS[config.layout ?? "full"].filter((part) => shows(config, part))
    };
  }
  schema(text) {
    const { config, site } = this;
    const line2 = config.layout === "line";
    const chart = shows(config, "show_chart");
    const bill = shows(config, "show_bill");
    const followed = site ? PERIODS.filter((period) => site.periods[period]) : PERIODS;
    const elementName = (id) => site?.elements.find((element) => element.id === id)?.name ?? "";
    const list = bill || shows(config, "show_legend") && shows(config, "show_share") && !chart;
    return [
      layoutField(COST_LAYOUTS, text),
      ...siteFields(config, text),
      {
        name: "period",
        selector: { select: { mode: "dropdown", options: followed.map((value) => ({ value, label: text(`periods.${value}`) })) } }
      },
      shownField(LAYOUT_PARTS[config.layout ?? "full"], (part) => text(`editor.${part}`)),
      ...chart ? [
        numberField("chart_rows", CHART_ROWS[0], CHART_ROWS.at(-1)),
        { name: "show_partial", selector: { boolean: {} } },
        { name: "show_usage", selector: { boolean: {} } },
        ...shows(config, "show_usage") ? [numberField("consumption_soft_max", 0, void 0, "any")] : [],
        numberField("cost_soft_max", 0, void 0, "any")
      ] : [],
      dropdown("tax", TAX_MODES, text),
      // Which side counts up matters only on a site that has income.
      ...site?.elements.some((element) => element.income) ? [dropdown("positive", POSITIVES, text)] : [],
      ...bill ? [dropdown("lines", LINES, text)] : [],
      // Named by the site, so they are offered once the site has been read.
      ...site ? [
        {
          name: "hidden_elements",
          selector: {
            select: {
              multiple: true,
              options: site.elements.map((element) => ({ value: element.id, label: element.name }))
            }
          }
        }
      ] : [],
      ...site && !line2 ? [
        {
          name: "picked_items",
          selector: {
            select: {
              multiple: true,
              options: site.items.map((item) => ({
                value: item.id,
                label: site.elements.length > 1 ? `${elementName(item.element)} \xB7 ${item.name}` : item.name
              }))
            }
          }
        },
        colorFields(site, site.elements, text)
      ] : [],
      ...list ? listRowsField(heightStyle(config, "grid") !== "") : []
    ];
  }
  configFrom(config) {
    partsFromTicks(config, LAYOUT_PARTS[this.config.layout ?? "full"]);
    if (config.site !== this.config.site) {
      delete config.hidden_elements;
      delete config.picked_items;
      delete config.colors;
    }
    for (const key of SOFT_MAXES) {
      if (!(Number(config[key]) > 0)) {
        delete config[key];
      }
    }
    tidy(config, {
      ...DEFAULTS,
      // The site's own default is left out too, so the card follows the site should its utility change.
      positive: this.site ? defaultPositive(this.site) : "costs",
      // By the layout before, whose default the form showed.
      chart_rows: defaultCostRows(this.config)
    });
    return config;
  }
};
if (!customElements.get("utility-cost-card-editor")) {
  customElements.define("utility-cost-card-editor", UtilityCostCardEditor);
}

// src/fade.ts
var fadeStyles = i`
    .fades {
        --fade-length: min(24px, 25%);
        scroll-padding-block: calc(var(--fade-top-offset, 0px) + var(--fade-length, 24px)) var(--fade-length, 24px);
    }

    .fade-top {
        mask-image:
            linear-gradient(
                to bottom,
                #000 var(--fade-top-offset, 0px),
                transparent var(--fade-top-offset, 0px),
                #000 calc(var(--fade-top-offset, 0px) + var(--fade-length, 24px))
            ),
            linear-gradient(#000, #000);
    }

    .fade-bottom {
        mask-image: linear-gradient(to top, transparent, #000 var(--fade-length, 24px)), linear-gradient(#000, #000);
    }

    .fade-top.fade-bottom {
        mask-image:
            linear-gradient(
                to bottom,
                #000 var(--fade-top-offset, 0px),
                transparent var(--fade-top-offset, 0px),
                #000 calc(var(--fade-top-offset, 0px) + var(--fade-length, 24px)),
                #000 calc(100% - var(--fade-length, 24px)),
                transparent
            ),
            linear-gradient(#000, #000);
    }

    /*
     * The fade stops short of the part's own scrollbar, which a second layer keeps whole. --look-bar is what the bar
     * takes, from look.ts, and nothing in a card without it.
     */
    .fade-top,
    .fade-bottom {
        mask-size:
            calc(100% - var(--look-bar, 0px)) 100%,
            var(--look-bar, 0px) 100%;
        mask-position:
            0 0,
            100% 0;
        mask-repeat: no-repeat;
    }

    /* Over the card's own scrollbar style, whatever its selector. */
    .scroll-hidden {
        scrollbar-width: none !important;
    }

    .scroll-hidden::-webkit-scrollbar {
        display: none;
    }
`;
function markFade(part) {
  const hidden = part.scrollHeight - part.clientHeight;
  part.classList.toggle("fade-top", hidden > 1 && part.scrollTop > 1);
  part.classList.toggle("fade-bottom", hidden > 1 && hidden - part.scrollTop > 1);
}
var onScroll = (event) => markFade(event.currentTarget);
var ScrollFade = class {
  constructor(host, parts, hidesBar = () => false) {
    this.host = host;
    this.parts = parts;
    this.hidesBar = hidesBar;
    /** Each followed part with the children whose size it watches. */
    this.followed = /* @__PURE__ */ new Map();
    this.resized = typeof ResizeObserver === "undefined" ? void 0 : new ResizeObserver((entries) => {
      for (const { target } of entries) {
        const part = this.followed.has(target) ? target : target.parentElement;
        if (part && this.followed.has(part)) {
          markFade(part);
        }
      }
    });
    host.addController(this);
  }
  hostConnected() {
    if (this.host.hasUpdated) {
      this.follow();
    }
  }
  hostUpdated() {
    if (this.host.isConnected) {
      this.follow();
    }
  }
  hostDisconnected() {
    for (const part of [...this.followed.keys()]) {
      this.forget(part);
    }
  }
  follow() {
    const hidesBar = this.hidesBar();
    const now = new Set(this.parts());
    for (const part of [...this.followed.keys()]) {
      if (!now.has(part)) {
        this.forget(part);
      }
    }
    for (const part of now) {
      if (!this.followed.has(part)) {
        part.addEventListener("scroll", onScroll, { passive: true });
        this.resized?.observe(part);
      }
      part.classList.add("fades");
      part.classList.toggle("scroll-hidden", hidesBar);
      const before = this.followed.get(part) ?? [];
      const children = [...part.children];
      before.filter((child) => !children.includes(child)).forEach((child) => this.resized?.unobserve(child));
      children.filter((child) => !before.includes(child)).forEach((child) => this.resized?.observe(child));
      this.followed.set(part, children);
      markFade(part);
    }
  }
  forget(part) {
    this.followed.get(part)?.forEach((child) => this.resized?.unobserve(child));
    this.followed.delete(part);
    part.removeEventListener("scroll", onScroll);
    this.resized?.unobserve(part);
    part.classList.remove("fades", "fade-top", "fade-bottom", "scroll-hidden");
  }
};

// src/look.ts
var lookHeader = /* @__PURE__ */ (() => i`
    .look-header {
        flex: none;
        display: flex;
        align-items: center;
        gap: 8px;
        height: 32px;
        min-width: 0;
    }

    .look-title {
        flex: 1 1 auto;
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        font-size: 20px;
        line-height: 24px;
        font-weight: 400;
        color: var(--primary-text-color);
    }

    /* Flex boxes without a line height: an inline icon's line box sits it below the disc's centre. */
    .look-disc {
        flex: none;
        display: flex;
        align-items: center;
        justify-content: center;
        line-height: 0;
        width: 32px;
        height: 32px;
        border-radius: 50%;
        background: color-mix(in srgb, var(--look-state, var(--secondary-text-color)) 16%, transparent);
        color: var(--look-state, var(--state-icon-color, var(--secondary-text-color)));
        --mdc-icon-size: 20px;
    }

    .look-disc ha-icon {
        display: flex;
    }

    /* The title's 24 px line ends 4 px above the row's end, so this line starts 2 px under it. */
    .look-sub {
        flex: none;
        min-width: 0;
        margin-top: -2px;
        font-size: 12px;
        line-height: 16px;
        color: var(--secondary-text-color);
    }

    /* Indented to the title: the disc and the gap. */
    .look-header:has(.look-disc) + .look-sub {
        padding-inline-start: 40px;
    }
`)();
var lookScroll = /* @__PURE__ */ (() => i`
    .look-scroll {
        overflow-y: auto;
        scrollbar-gutter: stable;
        scrollbar-color: auto;
        --look-before-bar: max(4px, (var(--look-pad, 16px) - var(--look-bar, 0px)) / 2);
        margin-inline-end: calc(-1 * (var(--look-before-bar) + var(--look-bar, 0px)));
        padding-inline-end: var(--look-before-bar);
    }

    .look-scroll::-webkit-scrollbar {
        width: 4px;
    }

    .look-scroll::-webkit-scrollbar-thumb {
        border-radius: 999px;
        background: color-mix(in srgb, var(--secondary-text-color) 45%, transparent);
    }

    .look-scroll::-webkit-scrollbar-thumb:hover {
        background: var(--secondary-text-color);
    }

    /* While a fold slides, set by the card on an ancestor, the thumb would change size on every frame. */
    .look-sliding .look-scroll::-webkit-scrollbar-thumb {
        background: transparent;
    }

    @supports not selector(::-webkit-scrollbar) {
        .look-scroll {
            scrollbar-width: thin;
            scrollbar-color: color-mix(in srgb, var(--secondary-text-color) 45%, transparent) transparent;
        }
    }
`)();
function markBar(host, scroller) {
  host.style.setProperty("--look-bar", `${scroller ? scroller.offsetWidth - scroller.clientWidth : 0}px`);
}
var lookSegments = /* @__PURE__ */ (() => i`
    .look-segments {
        flex: none;
        display: flex;
        box-sizing: border-box;
        height: 28px;
        border: 1px solid var(--divider-color);
        border-radius: 14px;
        overflow: hidden;
    }

    .look-segment {
        flex: 1 1 0;
        min-width: 0;
        position: relative;
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 4px;
        padding: 0 4px;
        border: 0;
        background: none;
        font: inherit;
        font-size: 12px;
        line-height: 16px;
        white-space: nowrap;
        color: var(--secondary-text-color);
        cursor: pointer;
        --mdc-icon-size: 16px;
    }

    .look-segment ha-icon {
        flex: none;
        display: flex;
    }

    .look-segment-count {
        flex: none;
        font-weight: 600;
        color: var(--primary-text-color);
    }

    .look-segment.on,
    .look-segment.on .look-segment-count {
        color: var(--primary-color);
    }

    .look-segment.on {
        font-weight: 500;
        background: color-mix(in srgb, var(--primary-color) 14%, transparent);
    }

    .look-segment .look-segment-count.look-warns {
        color: var(--warning-color, #ffa600);
    }

    .look-segments.look-names ha-icon {
        display: none;
    }

    /* Out of the way but laid out, so it can still be measured. */
    .look-segments.look-icons .look-segment-name {
        position: absolute;
        visibility: hidden;
    }

    .look-segment:focus-visible {
        outline: 2px solid var(--primary-color);
        outline-offset: -2px;
        border-radius: 14px;
    }

    @media (hover: hover) {
        .look-segment:not(.on):hover {
            color: var(--primary-text-color);
        }
    }
`)();
function segments(choices, chosen, pick) {
  return b2`<div class="look-segments" role="group">
        ${choices.map(
    ({ value, name, icon, count, warns }) => b2`<button
                    type="button"
                    class="look-segment ${value === chosen ? "on" : ""}"
                    aria-pressed=${value === chosen ? "true" : "false"}
                    aria-label=${count === void 0 ? name : `${name} ${count}`}
                    @click=${() => pick(value)}
                >
                    <ha-icon icon=${icon}></ha-icon>
                    <span class="look-segment-name">${name}</span>
                    ${count === void 0 ? A : b2`<b class="look-segment-count ${warns ? "look-warns" : ""}">${count}</b>`}
                </button>`
  )}
    </div>`;
}
var SEGMENT = { gap: 4, icon: 20, padding: 12, bold: 1.04 };
function fitSegments(root) {
  for (const control of root.querySelectorAll(".look-segments")) {
    const all = [...control.querySelectorAll(".look-segment")];
    if (!all.length || !control.clientWidth) continue;
    const name = (segment) => segment.querySelector(".look-segment-name");
    const widest = Math.max(
      ...all.map((segment) => {
        const count = segment.querySelector(".look-segment-count");
        return name(segment).scrollWidth * SEGMENT.bold + (count ? count.offsetWidth + SEGMENT.gap : 0);
      })
    );
    const room = control.clientWidth / all.length - SEGMENT.padding;
    const icons = widest > room;
    control.classList.toggle("look-icons", icons);
    control.classList.toggle("look-names", !icons && widest + SEGMENT.icon > room);
    for (const segment of all) segment.title = icons ? name(segment).textContent : "";
  }
}
var lookLine = /* @__PURE__ */ (() => i`
    .look-line {
        display: flex;
        flex-direction: row;
        align-items: center;
        gap: 10px;
        box-sizing: border-box;
        height: 56px;
        padding: 12px;
    }

    /* A line inside a card of 56 px, rather than the card itself, has what the card's border leaves, or it runs past the
       card's inside and its content sits below the middle. A panel view and some themes set the border's width to a 0
       without a unit, which makes the sum invalid, so the least height fills the card where a line has no disc. */
    .look-line.look-line-inset {
        height: calc(56px - 2 * var(--ha-card-border-width, 1px));
        min-height: min(56px, 100%);
    }

    .look-line-main {
        flex: 0 1 auto;
        min-width: 0;
        font-size: 16px;
        line-height: 24px;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
    }

    /* Its basis is 0, so the main text has the first claim on the room. The words and the icons lie in one cell, the
       hidden one keeping its width, so each can be measured whichever is shown. */
    .look-line-rest {
        flex: 1 1 0;
        min-width: 0;
        display: grid;
        justify-items: end;
        font-size: 13px;
        line-height: 20px;
        color: var(--secondary-text-color);
    }

    .look-rest-long,
    .look-rest-short {
        grid-area: 1 / 1;
        max-width: 100%;
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .look-rest-short {
        display: flex;
        align-items: center;
        gap: 10px;
        visibility: hidden;
    }

    .look-fit-icons .look-rest-long,
    .look-fit-none .look-rest-long {
        visibility: hidden;
    }

    .look-fit-icons .look-rest-short {
        visibility: visible;
    }

    .look-rest-item {
        display: inline-flex;
        align-items: center;
        gap: 3px;
        --mdc-icon-size: 16px;
    }

    .look-rest-item ha-icon {
        display: flex;
    }

    /* A part that is only an icon, in the words before the rest. */
    .look-rest-icon {
        display: inline-flex;
        vertical-align: -3px;
        margin-inline-end: 6px;
        --mdc-icon-size: 16px;
    }

    .look-rest-short .look-rest-icon {
        margin-inline-end: 0;
    }

    /* Hidden but still laid out, out of the flow at the row's end, so measureLine() can read the room it needs. */
    .look-line-iconic .look-line-label {
        position: absolute;
        inset-inline-end: 0;
        visibility: hidden;
        white-space: nowrap;
        pointer-events: none;
    }
`)();
function lineRest(parts, fit) {
  const icon = (part) => {
    const title = part.title ?? part.long ?? "";
    return b2`<ha-icon
            class="look-rest-icon ${part.tone ?? ""}"
            icon=${part.icon ?? ""}
            title=${title}
            aria-label=${title}
        ></ha-icon>`;
  };
  const worded = parts.filter((part) => part.long);
  return b2`<span class="look-line-rest">
        <span class="look-rest-long" aria-hidden=${fit.rest === "words" ? "false" : "true"}
            >${parts.filter((part) => !part.long && part.icon).map(icon)}${worded.map(
    (part, index) => b2`${index ? " \xB7 " : ""}<span class=${part.tone ?? ""} title=${part.title ?? A}>${part.long}</span>`
  )}</span
        >
        <span class="look-rest-short" aria-hidden=${fit.rest === "icons" ? "false" : "true"}>
            ${parts.filter((part) => part.icon && !part.minor).map(
    (part) => part.long || part.short !== void 0 ? b2`<span
                              class="look-rest-item ${part.tone ?? ""}"
                              title=${part.title ?? part.long ?? ""}
                              aria-label=${part.title ?? part.long ?? ""}
                              ><ha-icon icon=${part.icon}></ha-icon>${part.short ?? A}</span
                          >` : icon(part)
  )}
        </span>
    </span>`;
}
var SLACK_PX = 0.01;
var LABEL_ROOM_PX = 24;
function measureLine(root, drawn) {
  const cut = (part) => !!part && part.scrollWidth > part.clientWidth + SLACK_PX;
  const empty = (part) => !part || !part.textContent?.trim() && !part.childElementCount;
  const main = root.querySelector(".look-line-main");
  const text = root.querySelector(".look-line-label");
  let label = true;
  if (text && main) {
    if (drawn.label) {
      label = !cut(main);
    } else {
      const free = root.querySelector(".look-line-rest")?.clientWidth ?? 0;
      label = !cut(main) && free >= text.offsetWidth + LABEL_ROOM_PX;
    }
  }
  const long = root.querySelector(".look-rest-long");
  const short = root.querySelector(".look-rest-short");
  const rest = empty(long) || !cut(long) ? "words" : !empty(short) && !cut(short) ? "icons" : "none";
  return { rest, label };
}
var lookPlot = /* @__PURE__ */ (() => i`
    .look-plot {
        position: relative;
        box-sizing: border-box;
        overflow: hidden;
        border: 1px solid var(--plot-border, color-mix(in srgb, var(--secondary-text-color) 22%, transparent));
        border-radius: var(--plot-radius, 7px);
        background: var(--plot-ground, color-mix(in srgb, var(--secondary-text-color) 6%, transparent));
    }

    .look-plate {
        position: absolute;
        padding: 0 3px;
        border-radius: 3px;
        font-size: 10.5px;
        line-height: 15px;
        white-space: nowrap;
        color: var(--secondary-text-color);
        background: color-mix(in srgb, var(--card-background-color, #fff) 85%, transparent);
        pointer-events: none;
    }

    .look-plate.look-legend {
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 0 5px;
        font-size: 11px;
        line-height: 18px;
    }

    .look-axis-in {
        position: absolute;
        inset: auto 3px 3px;
        height: 15px;
        pointer-events: none;
    }

    .look-axis-in > .look-plate {
        bottom: 0;
        transform: translateX(-50%);
    }

    .look-axis-in > .look-plate:first-child {
        transform: none;
    }

    .look-axis-in > .look-plate:last-child {
        transform: translateX(-100%);
    }
`)();
var lookTip = /* @__PURE__ */ (() => i`
    .look-tip {
        position: absolute;
        z-index: 2;
        box-sizing: border-box;
        padding: 6px 8px;
        border-radius: 8px;
        border: 1px solid var(--divider-color, rgba(127, 127, 127, 0.25));
        background: var(--card-background-color, #fff);
        box-shadow: 0 2px 8px rgba(0, 0, 0, 0.3);
        color: var(--primary-text-color);
        font-size: 11px;
        line-height: 15px;
        white-space: nowrap;
        pointer-events: none;
    }

    .look-tip[hidden] {
        display: none;
    }
`)();
var PROBLEM_ICONS = {
  /** Nothing has been chosen in the card's settings yet. */
  setup: "mdi:cog-outline",
  /** What is chosen doesn't exist, or the card can't draw it. */
  missing: "mdi:help-circle-outline",
  /** It exists, but has no data right now. */
  unavailable: "mdi:cloud-off-outline"
};
var IDS_GAP_PX = 6;
var IDS_EDGE_PX = 8;
var lookMessage = /* @__PURE__ */ (() => i`
    .look-message {
        flex: none;
        display: flex;
        align-items: center;
        gap: 8px;
        min-width: 0;
        font-size: 13px;
        line-height: 18px;
        color: var(--secondary-text-color);
        --mdc-icon-size: 20px;
    }

    .look-message > ha-icon {
        flex: none;
        display: flex;
    }

    .look-message-text {
        min-width: 0;
        overflow-wrap: anywhere;
    }

    .look-header + .look-message:not(.look-middle) {
        margin-top: 8px;
    }

    .look-message.look-middle {
        flex: 1 1 auto;
        box-sizing: border-box;
        justify-content: center;
        text-align: center;
    }

    .look-message.look-middle:not(.look-beside) {
        flex-direction: column;
        gap: 6px;
        --mdc-icon-size: 24px;
    }

    .look-plot > .look-message.look-middle {
        position: absolute;
        inset: 0;
        padding: 0 12px;
    }

    /* Beside its icon the text has one line, and the button after it stays whole. */
    .look-message.look-beside .look-message-text {
        display: flex;
        align-items: center;
        gap: 4px;
    }

    .look-message.look-beside .look-message-words {
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    /* A 24 px target that leaves the line 18 px high. */
    .look-ids-button {
        flex: none;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        box-sizing: border-box;
        width: 24px;
        height: 24px;
        margin: -3px 0;
        padding: 0;
        border: 0;
        border-radius: 50%;
        vertical-align: middle;
        line-height: 0;
        background: none;
        color: inherit;
        cursor: pointer;
        --mdc-icon-size: 16px;
    }

    .look-ids-button ha-icon {
        display: flex;
    }

    .look-ids-button.look-pinned {
        background: color-mix(in srgb, var(--secondary-text-color) 16%, transparent);
    }

    .look-ids-button:focus-visible {
        outline: 2px solid var(--primary-color);
    }

    @media (hover: hover) {
        .look-ids-button:hover {
            background: color-mix(in srgb, var(--secondary-text-color) 16%, transparent);
        }
    }

    /* The tooltip's box, in the top layer, where no card clips it. */
    .look-ids {
        position: fixed;
        inset: auto;
        margin: 0;
        box-sizing: border-box;
        max-width: calc(100vw - 16px);
        padding: 6px 8px;
        border-radius: 8px;
        border: 1px solid var(--divider-color, rgba(127, 127, 127, 0.25));
        background: var(--card-background-color, #fff);
        box-shadow: 0 2px 8px rgba(0, 0, 0, 0.3);
        color: var(--primary-text-color);
        font-size: 11px;
        line-height: 15px;
        text-align: start;
        overflow-wrap: anywhere;
        user-select: text;
    }
`)();
var shownIds;
function hideIds() {
  shownIds?.togglePopover(false);
}
function showIds(button) {
  const popup = button.nextElementSibling;
  popup.togglePopover(true);
  const at = button.getBoundingClientRect();
  const { offsetWidth: width, offsetHeight: height } = popup;
  const left = Math.min(at.left + at.width / 2 - width / 2, window.innerWidth - width - IDS_EDGE_PX);
  const above = at.top - IDS_GAP_PX - height;
  popup.style.left = `${Math.max(left, IDS_EDGE_PX)}px`;
  popup.style.top = `${above >= IDS_EDGE_PX ? above : at.bottom + IDS_GAP_PX}px`;
  shownIds = popup;
  window.addEventListener("scroll", hideIds, true);
}
function enterIds(event) {
  const button = event.currentTarget;
  button.popoverTargetElement = button.nextElementSibling;
  if (event.pointerType === "mouse" && !button.classList.contains("look-pinned")) showIds(button);
}
function leaveIds(event) {
  const button = event.currentTarget;
  if (event.pointerType === "mouse" && !button.classList.contains("look-pinned")) {
    button.nextElementSibling.togglePopover(false);
  }
}
function pinIds(event) {
  event.preventDefault();
  event.stopPropagation();
  const button = event.currentTarget;
  if (button.classList.toggle("look-pinned")) showIds(button);
  else button.nextElementSibling.togglePopover(false);
}
function closingIds(event) {
  if (event.newState !== "closed") return;
  const popup = event.currentTarget;
  popup.previousElementSibling?.classList.remove("look-pinned");
  if (shownIds === popup) {
    shownIds = void 0;
    window.removeEventListener("scroll", hideIds, true);
  }
}
function idsInfo(ids) {
  return b2`<button
            class="look-ids-button"
            type="button"
            aria-label=${ids.join(", ")}
            @pointerenter=${enterIds}
            @pointerleave=${leaveIds}
            @click=${pinIds}
        >
            <ha-icon icon="mdi:information-outline"></ha-icon>
        </button>
        <div class="look-ids" popover="auto" @beforetoggle=${closingIds} @click=${(event) => event.stopPropagation()}>
            ${ids.map((id) => b2`<div>${id}</div>`)}
        </div>`;
}
function message(classes, icon, text, ids) {
  return b2`<div class="look-message ${classes}">
        <ha-icon icon=${icon}></ha-icon>
        <div class="look-message-text">
            <span class="look-message-words" title=${classes.includes("look-beside") ? text : A}>${text}</span>
            ${ids.length ? idsInfo(ids) : A}
        </div>
    </div>`;
}
function problem(kind, text, { ids = [], beside = false } = {}) {
  return message(beside ? "look-middle look-beside" : "look-middle", PROBLEM_ICONS[kind], text, ids);
}
function nothingToShow(icon, text, { middle = false, beside = false } = {}) {
  return message(`${middle ? "look-middle" : ""} ${middle && beside ? "look-beside" : ""}`.trim(), icon, text, []);
}
var DIALOG_MIN_PX = 320;
var DIALOG_EDGE_PX = 8;
var lookDialog = /* @__PURE__ */ (() => i`
    .look-dialog {
        position: fixed;
        inset: auto;
        margin: 0;
        box-sizing: border-box;
        flex-direction: column;
        /* The browser's own limit leaves a dialog narrower than its card in a narrow window. */
        max-width: none;
        max-height: min(70vh, 480px);
        border: 1px solid var(--ha-card-border-color, var(--divider-color, #e0e0e0));
        border-radius: var(--ha-card-border-radius, 12px);
        background:
            linear-gradient(
                var(--ha-card-background, var(--card-background-color, #fff)),
                var(--ha-card-background, var(--card-background-color, #fff))
            ),
            var(--primary-background-color, #fff);
        color: var(--primary-text-color);
        box-shadow: 0 8px 24px rgba(0, 0, 0, 0.3);
        /* The dialog itself takes the focus after a press on nothing in it, and a key then outlines all of it. */
        outline: none;
        animation: look-dialog-in var(--ha-animation-duration-normal, 250ms) ease;
    }

    .look-dialog[open] {
        display: flex;
    }

    .look-dialog::backdrop {
        background: rgba(0, 0, 0, 0.2);
    }

    /* A dialog over a whole card dims that card alone. The backdrop stays, clear, as it takes the clicks beside it. */
    .look-dims {
        position: relative;
    }

    .look-dims dialog::backdrop {
        background: none;
    }

    .look-dims:has(dialog:modal)::after {
        content: "";
        position: absolute;
        inset: 0;
        z-index: 10;
        border-radius: inherit;
        background: rgba(0, 0, 0, 0.6);
        animation: look-dim-in var(--ha-animation-duration-normal, 250ms) ease;
    }

    @keyframes look-dim-in {
        from {
            opacity: 0;
        }
    }

    @keyframes look-dialog-in {
        from {
            opacity: 0;
            transform: scale(0.97);
        }
    }

    @media (prefers-reduced-motion: reduce) {
        .look-dialog,
        .look-dims:has(dialog:modal)::after {
            animation: none;
        }
    }
`)();
function placeDialog(dialog, line2) {
  const box = line2.getBoundingClientRect();
  const width = Math.min(Math.max(box.width, DIALOG_MIN_PX), window.innerWidth - 2 * DIALOG_EDGE_PX);
  dialog.style.width = `${width}px`;
  dialog.style.left = `${Math.min(Math.max(box.left, DIALOG_EDGE_PX), window.innerWidth - width - DIALOG_EDGE_PX)}px`;
  const lowest = window.innerHeight - dialog.offsetHeight - DIALOG_EDGE_PX;
  dialog.style.top = `${Math.max(Math.min(box.top, lowest), DIALOG_EDGE_PX)}px`;
}
var pressedBeside = /* @__PURE__ */ new WeakSet();
function closeBeside(event) {
  const dialog = event.currentTarget;
  const { clientX: x2, clientY: y3 } = event;
  const box = dialog.getBoundingClientRect();
  const beside = event.target === dialog && (x2 < box.left || x2 > box.right || y3 < box.top || y3 > box.bottom);
  if (event.type === "pointerdown") {
    pressedBeside[beside ? "add" : "delete"](dialog);
  } else if (beside && pressedBeside.has(dialog)) {
    dialog.close();
  }
}

// src/plot.ts
var NUMBER_HEIGHT = 15;
var NUMBER_GAP = 3;
var LEGEND_PADDING = 5;
var LEGEND_SHARE = 0.3;
var PLOT_SIDE = 4;
var INSET = PLOT_SIDE + 1;
function alongBars(event) {
  const plot = event.currentTarget.getBoundingClientRect();
  return Math.min(Math.max((event.clientX - plot.left - INSET) / (plot.width - 2 * INSET), 0), 1 - 1e-6);
}
var LABEL_SHARE = 0.013;
var labelFits = (share, label) => Math.min(share, 1 - share) >= label.length * LABEL_SHARE;
var numbersRoom = (numbers2, unit) => numbers2.map((number) => `${number} ${unit}`).join("\n");
function drawnScale(card) {
  const own2 = parseFloat(getComputedStyle(card).width) || card.offsetWidth;
  return card.getBoundingClientRect().width / own2 || 1;
}
function fitLegend(legend, plot, scale2) {
  if (!legend || !plot?.clientHeight) {
    return { share: 0, covers: 0 };
  }
  const room = (plot.querySelector("[data-room]")?.offsetWidth ?? 0) + 2 * NUMBER_GAP;
  legend.style.width = "";
  const entries = [...legend.children].map((entry) => entry.getBoundingClientRect());
  const width = Math.max(...entries.map((entry) => entry.right)) - Math.min(...entries.map((entry) => entry.left));
  legend.style.width = `${Math.ceil(width / scale2 + 2 * LEGEND_PADDING)}px`;
  const part = (height) => Math.min(Math.round(height / plot.clientHeight * 100) / 100, 1);
  return {
    share: part(legend.offsetHeight + 2 * NUMBER_GAP),
    covers: legend.offsetLeft < room ? part(legend.offsetHeight) : 0
  };
}
var plotStyles = i`
    .chart {
        display: flex;
        flex-direction: column;
        min-height: 0;
    }
    /* The popup is beside the plot, which clips what it holds. */
    .frame {
        position: relative;
        flex: 1 1 0;
        min-height: 0;
        display: flex;
    }
    .frame > .look-plot {
        flex: 1 1 0;
        min-width: 0;
    }
    /* Each number is under its line, over the bars. */
    .numbers {
        position: absolute;
        inset: 0;
        container-type: size;
        pointer-events: none;
    }
    .numbers [data-room]::before {
        content: attr(data-room);
        white-space: pre;
    }
    .numbers [data-room] {
        visibility: hidden;
        font-style: normal;
    }
    .numbers .look-plate {
        left: ${NUMBER_GAP}px;
        margin-top: ${NUMBER_GAP}px;
        font-variant-numeric: tabular-nums;
    }
    .numbers.rate .look-plate {
        left: auto;
        right: ${NUMBER_GAP}px;
    }
    /* A low chart has room for the first number only. */
    @container (max-height: 72px) {
        .numbers span + span {
            display: none;
        }
    }
    .look-plate.look-legend {
        top: ${NUMBER_GAP}px;
        right: ${NUMBER_GAP}px;
        box-sizing: border-box;
        max-width: calc(100% - ${2 * NUMBER_GAP}px);
        max-height: calc(100% - ${2 * NUMBER_GAP}px);
        overflow: hidden;
        flex-wrap: wrap;
        gap: 0 10px;
    }
    .look-legend > span {
        display: flex;
        align-items: center;
        min-width: 0;
        max-width: 100%;
        white-space: nowrap;
    }
    .dot {
        display: inline-block;
        flex: none;
        width: 8px;
        height: 8px;
        border-radius: 2px;
        margin-inline-end: 5px;
    }
    /* As wide as the bars, so its labels are under them. */
    .axis {
        flex: none;
        position: relative;
        margin: 0 ${INSET}px;
        height: 18px;
        box-sizing: border-box;
        padding-top: 4px;
        font-size: 10.5px;
        line-height: 14px;
        font-variant-numeric: tabular-nums;
        color: var(--secondary-text-color);
    }
    .axis span {
        position: absolute;
        transform: translateX(-50%);
        white-space: nowrap;
    }
    .tip {
        display: flex;
        flex-direction: column;
        min-width: 120px;
        max-width: 70%;
    }
    .tip > span {
        display: flex;
        justify-content: space-between;
        gap: 12px;
        color: var(--secondary-text-color);
    }
    /* A name too long for the popup wraps under itself, and its amount stays on the right. */
    .tip > span > :first-child {
        display: flex;
        min-width: 0;
        white-space: normal;
    }
    .tip > span > :last-child {
        flex: none;
    }
    .tip .dot {
        margin-top: 3.5px;
    }
    .tip .rule {
        margin-top: 2px;
        padding-top: 3px;
        border-top: 1px solid var(--divider-color);
    }
    .tip em {
        font-style: normal;
        color: var(--primary-color);
    }
`;

// src/scale.ts
function niceUp(value) {
  if (!(value > 0)) {
    return 0;
  }
  const power = 10 ** Math.floor(Math.log10(value));
  const lead = value / power;
  return (lead <= 1.000001 ? 1 : lead <= 2.000001 ? 2 : lead <= 2.500001 ? 2.5 : lead <= 5.000001 ? 5 : 10) * power;
}
function decimals(step) {
  if (!(step > 0)) {
    return 0;
  }
  const power = Math.floor(Math.log10(step));
  const half = Math.abs(step / 10 ** power - 2.5) < 1e-3 ? 1 : 0;
  return Math.min(Math.max(-power + half, 0), 6);
}
function scale(value) {
  const step = niceUp(value / 3);
  return { step, steps: step ? Math.max(Math.ceil(value / step - 1e-9), 2) : 2 };
}
function twoSided(top, bottom) {
  if (!(bottom > 0)) {
    return { ...scale(top), below: 0 };
  }
  const step = niceUp((top + bottom) / 3);
  const above = top > 0 ? Math.ceil(top / step - 1e-9) : 0;
  const below = Math.max(Math.ceil(bottom / step - 1e-9), 1);
  return { step, steps: Math.max(above + below, 2), below };
}

// src/site-card.ts
var NARROW_PX = 400;
var MESSAGE_PX = 52;
var PARTS2 = [".look-header", ".look-segments", ".amounts", ".estimate", ".share", ".chart", ".list", ".length", ".tiles"];
var OWN_OPTIONS = ["layout", "rows", "height", "grid_options", "layout_options"];
var own = /* @__PURE__ */ new WeakMap();
function ownEntities(entities) {
  if (!entities) {
    return [];
  }
  let found = own.get(entities);
  if (!found) {
    found = Object.values(entities).filter((entity) => entity?.platform === DOMAIN);
    own.set(entities, found);
  }
  return found;
}
async function firstSite(hass) {
  try {
    const entries = await hass?.callWS?.({ type: "config_entries/get", domain: DOMAIN });
    return entries?.length ? { site: entries[0].entry_id } : {};
  } catch {
    return {};
  }
}
var SiteCard = class extends i4 {
  constructor() {
    super(...arguments);
    this.narrow = false;
    this.low = false;
    this.lineFit = { rest: "words", label: true };
    this.headroom = 0;
    this.covered = 0;
    /** Counts the reads started, so an answer that a later read has overtaken is dropped. */
    this.reads = 0;
    this.resizes = typeof ResizeObserver === "undefined" ? void 0 : new ResizeObserver(() => this.measure());
    this.touched = (event) => {
      const own2 = (target) => target instanceof Element && target.matches(".frame") && this.renderRoot.contains(target);
      if (!event.composedPath().some(own2)) {
        this.touchedElsewhere();
      }
    };
    this.openDialog = () => {
      const dialog = this.renderRoot.querySelector("dialog");
      const line2 = this.renderRoot.querySelector("ha-card");
      if (!dialog || !line2 || dialog.open || !this.config) {
        return;
      }
      const inner = document.createElement(this.localName);
      const full = Object.fromEntries(Object.entries(this.config).filter(([key]) => !OWN_OPTIONS.includes(key)));
      inner.setConfig(full);
      inner.adopt(this);
      inner.hass = this.hass;
      inner.toggleAttribute("in-dialog", true);
      this.inner = inner;
      dialog.replaceChildren(inner);
      dialog.showModal();
      placeDialog(dialog, line2);
      void inner.updateComplete.then(() => dialog.open && placeDialog(dialog, line2));
      window.addEventListener("resize", this.place);
      window.addEventListener("scroll", this.place, true);
    };
    this.place = () => {
      const dialog = this.renderRoot.querySelector("dialog");
      const line2 = this.renderRoot.querySelector("ha-card");
      if (dialog?.open && line2) {
        placeDialog(dialog, line2);
      }
    };
    this.dialogClosed = () => {
      this.stopFollowing();
      this.renderRoot.querySelector("dialog")?.replaceChildren();
      this.inner = void 0;
      this.renderRoot.querySelector(".look-line")?.focus();
    };
  }
  connectedCallback() {
    super.connectedCallback();
    document.addEventListener("pointerdown", this.touched);
    if (this.hasUpdated) {
      void this.read();
      this.requestUpdate();
    }
  }
  disconnectedCallback() {
    super.disconnectedCallback();
    document.removeEventListener("pointerdown", this.touched);
    this.stopFollowing();
    this.resizes?.disconnect();
    this.observed = void 0;
    this.renderRoot.querySelector("dialog[open]")?.close();
  }
  /** Home Assistant hands over a new `hass` on every state change, none of which the card reads. */
  shouldUpdate(changed) {
    if (changed.size > 1 || !changed.has("hass")) {
      return true;
    }
    const before = changed.get("hass");
    return !before || this.language(before) !== this.language() || before.config?.time_zone !== this.hass?.config?.time_zone || before.entities !== this.hass?.entities;
  }
  updated(changed) {
    if (this.inner && changed.has("hass")) {
      this.inner.hass = this.hass;
    }
    const card = this.renderRoot.querySelector("ha-card");
    if (card && this.isConnected && card !== this.observed) {
      this.resizes?.disconnect();
      this.resizes?.observe(card, { box: "border-box" });
      this.observed = card;
    }
    markBar(this, this.renderRoot.querySelector(".look-scroll"));
    this.measure();
  }
  // ---- Settings ----
  fail(key, options) {
    throw new Error(translate(browserLanguage(), `common.${key}`).replace("{options}", options?.join(", ") ?? ""));
  }
  /** The checks both cards have. `least` is the fewest rows the card can be held to by its own options. */
  checkShared(config, layouts, removed, least) {
    const gone = [...removed.filter((name) => name in config), ...removedOptions(config)];
    if (gone.length) {
      this.fail("removed_options", gone);
    }
    if (config.layout != null && !layouts.includes(config.layout)) {
      this.fail("invalid_option", ["layout"]);
    }
    if (!validRows(config, least) || !validHeight(config, least) || !validListRows(config)) {
      this.fail("invalid_size", [String(least)]);
    }
    if (!validChartRows(config.chart_rows, CHART_ROWS)) {
      this.fail("invalid_option", ["chart_rows"]);
    }
    if (config.icon_mode != null && !ICON_MODES.includes(config.icon_mode)) {
      this.fail("invalid_option", ["icon_mode"]);
    }
  }
  isLine() {
    return this.config?.layout === "line";
  }
  // ---- Height ----
  /** In units of 50 px, for a masonry view. */
  getCardSize() {
    const config = this.config;
    const rows = config && gridRows(config);
    return Math.ceil((this.isLine() ? 56 : rows ? rows * 64 - 8 : this.ownHeight()) / 50);
  }
  /** Left to itself the card has rows by what its site is made of, so it asks for none, which fits the cell to it. */
  getGridOptions() {
    const columns = { columns: 12, min_columns: this.leastColumns(), max_columns: 12 };
    if (this.isLine()) {
      return { ...columns, rows: 1, min_rows: 1, max_rows: 1 };
    }
    const rows = this.config && gridRows(this.config);
    return { ...columns, ...rows ? { rows } : {}, min_rows: rowsFor(this.leastHeight()) };
  }
  leastColumns() {
    return 12;
  }
  /** Whether the card's height is set from outside: rows of the layout tab, or its own `rows` or `height`. */
  held() {
    return !this.isLine() && heightStyle(this.config ?? {}, this.layout) !== "";
  }
  /** The card around its content, or around what keeps it from showing any, which leaves the height as it is. */
  card(content, trouble) {
    const line2 = this.isLine();
    const height = line2 ? "height: 56px" : heightStyle(this.config ?? {}, this.layout) || `height: ${wholeRowsFor(this.ownHeight())}px`;
    return b2`<ha-card class="${this.narrow ? "narrow" : ""} ${line2 ? "line" : ""} ${this.held() ? "held" : ""}" style=${height}>
                ${trouble ? this.without(trouble) : content}
            </ha-card>
            ${line2 ? b2`<dialog
                          class="look-dialog"
                          aria-label=${this.heading() || A}
                          @close=${this.dialogClosed}
                          @pointerdown=${closeBeside}
                          @click=${closeBeside}
                      ></dialog>` : A}`;
  }
  // ---- Parts ----
  /** The site's name unless the card has a title of its own. One of spaces is none. */
  heading() {
    return (this.config?.title || this.site?.name || "").trim();
  }
  /** The icon's disc, in the colour of what the card shows where it has one, or nothing without an icon. */
  disc(color) {
    const icon = iconModeOf(this.config) === "custom" ? this.config?.icon?.trim() : ICONS[this.site?.utility ?? ""] ?? ICONS.other;
    return icon ? b2`<div class="look-disc" style=${color ? `--look-state: ${color}` : A}><ha-icon .icon=${icon}></ha-icon></div>` : A;
  }
  head(aside, color) {
    return this.header(this.heading(), this.disc(color), aside);
  }
  header(title, disc, aside = A) {
    return b2`<div class="look-header">
            ${disc}<span class="look-title" title=${title || A}>${title}</span>${aside}${this.closeButton()}
        </div>`;
  }
  /** Whether this is the whole card in a line's dialog, which then has the dialog's close button in its header. */
  inDialog() {
    return this.hasAttribute("in-dialog");
  }
  closeButton() {
    return this.inDialog() ? b2`<button
                  type="button"
                  class="close"
                  title=${this.text("card.close")}
                  aria-label=${this.text("card.close")}
                  @click=${() => this.closest("dialog")?.close()}
              >
                  <ha-icon icon="mdi:close"></ha-icon>
              </button>` : A;
  }
  /** What keeps the card from showing its site. `unavailable` is the text of a failure that passes. */
  trouble(unavailable) {
    if (!this.config?.site) {
      return { kind: "setup", text: "no_site" };
    }
    return this.failed && (this.failed === "not_found" ? { kind: "missing", text: "not_found" } : { kind: "unavailable", text: unavailable });
  }
  /** The trouble in the middle of the card, under what the configuration itself gives the header. */
  without({ kind, text }) {
    const said = (beside) => problem(kind, this.text(`common.${text}`), { beside });
    if (this.isLine()) {
      return b2`<div class="look-line look-line-inset">${said(true)}</div>`;
    }
    const config = this.config;
    const title = (config.title ?? "").trim();
    const disc = iconModeOf(config) === "custom" ? this.disc() : A;
    const headed = Boolean(title) || disc !== A || this.inDialog();
    const rows = gridRows(config) ?? rowsFor(this.ownHeight());
    return b2`${headed ? this.header(title, disc) : A}${said(headed && rows < 3)}`;
  }
  // ---- The line and its dialog ----
  /** The card in one row, which opens the whole card in a dialog. */
  line(main, rest, color) {
    const title = this.heading();
    return b2`<div
            class="look-line look-line-inset tap look-fit-${this.lineFit.rest}"
            role="button"
            tabindex="0"
            aria-haspopup="dialog"
            title=${title || A}
            @click=${this.openDialog}
            @keydown=${(event) => this.pressed(event, this.openDialog)}
        >
            ${this.disc(color)}
            <span class="look-line-main">${main}</span>
            ${lineRest(rest, this.lineFit)}
        </div>`;
  }
  stopFollowing() {
    window.removeEventListener("resize", this.place);
    window.removeEventListener("scroll", this.place, true);
  }
  pressed(event, act) {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      act();
    }
  }
  // ---- The figures' sensors ----
  /** The site's own sensor with a translation key. None for one that is disabled, which the frontend doesn't list. */
  sensor(key) {
    const { entities, devices } = this.hass ?? {};
    const entry = this.config?.site;
    return ownEntities(entities).find(
      (entity) => entity.translation_key === key && devices?.[entity.device_id ?? ""]?.config_entries.includes(entry ?? "")
    )?.entity_id;
  }
  /** A figure that stands for a sensor, which a press opens, or the figure alone when there is nothing to open. */
  tappable(entity, content, part = "", title) {
    if (!entity) {
      return b2`<span class=${part} title=${title ?? A}>${content}</span>`;
    }
    const open = () => this.dispatchEvent(new CustomEvent("hass-more-info", { detail: { entityId: entity }, bubbles: true, composed: true }));
    return b2`<span
            class="${part} tap"
            role="button"
            tabindex="0"
            title=${title ?? A}
            @click=${open}
            @keydown=${(event) => this.pressed(event, open)}
            >${content}</span
        >`;
  }
  // ---- Measuring ----
  /**
   * Places what whole rows leave over when there is no chart to take it: around the bill's lines, then in the gaps, and
   * the rest above and below the parts. `content` is what the parts take.
   */
  spread(content, lines, count = 0) {
    const card = this.renderRoot.querySelector("ha-card");
    if (!card) {
      return;
    }
    const parts = card.querySelectorAll(`:scope > :is(${PARTS2.join(", ")})`);
    const charted = this.isLine() || card.querySelector(".chart, .look-message") !== null;
    const { line: line2, gap } = spread(charted ? 0 : card.offsetHeight - content, count, parts.length - 1);
    card.style.setProperty("--gap-grows", `${gap}px`);
    if (line2) {
      lines?.style.setProperty("--tight", `${-line2}px`);
    }
  }
  /**
   * What follows the card's size: its padding, and how the segments, the line and the legend fit. Measured in the
   * observer and after a render, not in the next frame, so a resized card is never painted half settled.
   */
  measure() {
    const card = this.renderRoot.querySelector("ha-card");
    if (!card?.offsetWidth) {
      return;
    }
    this.narrow = card.offsetWidth < NARROW_PX;
    fitSegments(card);
    const told = card.querySelector(".look-plot > .look-message")?.parentElement;
    if (told) {
      this.low = told.clientHeight < MESSAGE_PX;
    }
    if (this.isLine() && card.querySelector(".look-line")) {
      const fit = measureLine(card, this.lineFit);
      if (fit.rest !== this.lineFit.rest) {
        this.lineFit = fit;
      }
    }
    const legend = card.querySelector(".look-legend");
    const { share, covers: covers2 } = fitLegend(legend, legend?.closest(".look-plot") ?? null, drawnScale(card));
    this.headroom = share;
    this.covered = covers2;
  }
  // ---- Texts ----
  money(value, digits = 2) {
    return numberFormat(this.language(), {
      style: "currency",
      currency: this.site.currency,
      minimumFractionDigits: digits,
      maximumFractionDigits: digits
    }).format(value);
  }
  number(value, digits, most = digits) {
    return numberFormat(this.language(), { minimumFractionDigits: digits, maximumFractionDigits: most }).format(value);
  }
  format(at, options) {
    return dateFormat(this.language(), { ...options, timeZone: this.zone() }).format(at);
  }
  /** Home Assistant's own zone, which the integration's periods and the recorder's days are counted in. */
  zone() {
    return this.hass?.config?.time_zone;
  }
  language(hass = this.hass) {
    return hass?.locale?.language ?? hass?.language ?? browserLanguage();
  }
  text(key) {
    return translate(this.language(), key);
  }
};
__decorateClass([
  n4({ attribute: false })
], SiteCard.prototype, "hass", 2);
__decorateClass([
  n4({ attribute: false })
], SiteCard.prototype, "layout", 2);
__decorateClass([
  r5()
], SiteCard.prototype, "config", 2);
__decorateClass([
  r5()
], SiteCard.prototype, "site", 2);
__decorateClass([
  r5()
], SiteCard.prototype, "failed", 2);
__decorateClass([
  r5()
], SiteCard.prototype, "narrow", 2);
__decorateClass([
  r5()
], SiteCard.prototype, "low", 2);
__decorateClass([
  r5()
], SiteCard.prototype, "lineFit", 2);
__decorateClass([
  r5()
], SiteCard.prototype, "headroom", 2);
__decorateClass([
  r5()
], SiteCard.prototype, "covered", 2);

// src/styles.ts
var cardStyles = [
  lookHeader,
  lookScroll,
  lookLine,
  lookPlot,
  lookTip,
  lookDialog,
  lookSegments,
  lookMessage,
  fadeStyles,
  plotStyles,
  i`
        :host {
            display: block;
            /* For the card inside to fill the rows its cell is held to. */
            height: 100%;
            --plot-grid: color-mix(in srgb, var(--secondary-text-color) 14%, transparent);
            --utility-ground: color-mix(in srgb, var(--secondary-text-color) 6%, transparent);
            --utility-track: color-mix(in srgb, var(--secondary-text-color) 14%, transparent);
            --utility-lit: color-mix(in srgb, var(--secondary-text-color) 12%, transparent);
            --utility-slide: 0.6s ease-out;
        }
        ha-card {
            display: flex;
            flex-direction: column;
            gap: calc(${PART_GAP}px + var(--gap-grows, 0px));
            justify-content: safe center;
            box-sizing: border-box;
            position: relative;
            padding: 16px;
            overflow: hidden;
            transition: none;
        }
        ha-card.narrow {
            padding: 12px;
        }
        ha-card.narrow > * {
            --look-pad: 12px;
        }
        ha-card.line {
            padding: 0;
            gap: 0;
        }
        ha-card > * {
            flex: none;
        }
        /* The line under the title is a part of the header, so it takes the gap back. */
        .look-header + .look-sub {
            margin-top: calc(-${PART_GAP + 2}px - var(--gap-grows, 0px));
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
        }
        b {
            font-weight: 500;
            color: var(--primary-text-color);
        }
        button {
            font: inherit;
            color: inherit;
            background: none;
            border: 0;
            padding: 0;
            cursor: pointer;
        }
        button:disabled {
            cursor: default;
        }
        .tap {
            cursor: pointer;
            border-radius: 4px;
        }
        .tap:focus-visible,
        .arrow:focus-visible,
        .close:focus-visible {
            outline: 2px solid var(--primary-color);
            outline-offset: 1px;
        }
        .look-line.tap:focus-visible {
            outline-offset: -2px;
            border-radius: calc(var(--ha-card-border-radius, 12px) - 1px);
        }
        .big {
            flex: none;
            font-size: 24px;
            line-height: 30px;
            font-weight: 500;
            white-space: nowrap;
            font-variant-numeric: tabular-nums;
            color: var(--primary-text-color);
        }
        .big small {
            font-size: 13px;
            font-weight: 400;
            color: var(--secondary-text-color);
        }
        .arrow {
            flex: none;
            display: flex;
            align-items: center;
            justify-content: center;
            width: 32px;
            height: 32px;
            border-radius: 50%;
            color: var(--secondary-text-color);
            --mdc-icon-size: 20px;
        }
        .arrow ha-icon,
        .close ha-icon {
            display: flex;
        }
        .close {
            flex: none;
            display: grid;
            place-items: center;
            width: 40px;
            height: 40px;
            margin: -4px -8px -4px 0;
            border-radius: 50%;
            color: var(--secondary-text-color);
            --mdc-icon-size: 20px;
        }
        .arrow:disabled {
            opacity: 0.3;
        }
        @media (hover: hover) {
            .tap:hover {
                background: var(--utility-lit);
            }
            .close:hover,
            .arrow:not(:disabled):hover {
                color: var(--primary-text-color);
                background: var(--utility-lit);
            }
        }
        /* As high as the window lets it be, as a whole card is mostly charts, which are no use cut. */
        .look-dialog {
            padding: 0;
            max-height: calc(100dvh - 16px);
            overflow: auto;
            scrollbar-width: thin;
            scrollbar-color: color-mix(in srgb, var(--secondary-text-color) 40%, transparent) transparent;
        }
        /* The whole card in the dialog draws no frame of its own, as the dialog is its card. Set on the card, not on the
           dialog, whose own background reads the same variable. */
        :host([in-dialog]) ha-card {
            --ha-card-border-width: 0;
            --ha-card-box-shadow: none;
            --ha-card-background: transparent;
        }
    `
];

// src/prices.ts
var HOUR_MS3 = 36e5;
var DAY_MS2 = 24 * HOUR_MS3;
function readPrices(site, rows, colors = {}) {
  const selling = sells(site);
  const elements = site.elements.filter((element) => Boolean(element.income) === selling);
  const slots = (from) => from.map(([start, end, prices]) => {
    const whole = selling ? elements.reduce((sum2, element) => sum2 + (prices[element.id] ?? 0), 0) : prices.total;
    return { start: Date.parse(start), end: Date.parse(end), total: whole, whole, prices };
  });
  const known = slots(rows.known);
  const ahead = slots(rows.ahead);
  const priced = elements.filter((element) => [...known, ...ahead].some((slot) => slot.prices[element.id]));
  const parts = priced.map((element) => ({
    id: element.id,
    name: element.name,
    color: elementColor(site, element, colors),
    moves: site.items.some((item) => item.element === element.id && item.kind === "sensor")
  }));
  return {
    parts,
    stacked: [...parts.filter((part) => !part.moves), ...parts.filter((part) => part.moves)],
    known,
    ahead,
    // What was predicted is the total, which on a site that sells isn't what is shown.
    predicted: selling ? [] : rows.predicted.map(([start, end, total2]) => ({ start: Date.parse(start), end: Date.parse(end), total: total2 }))
  };
}
function hasBoth(prices) {
  return prices.parts.some((part) => part.moves) && prices.parts.some((part) => !part.moves);
}
function changingOnly(prices) {
  const rest = (slot) => prices.parts.filter((part) => !part.moves).reduce((sum2, part) => sum2 + (slot?.prices[part.id] ?? 0), 0);
  const cut = (slot) => ({ ...slot, total: slot.total - rest(slot) });
  return {
    parts: prices.parts.filter((part) => part.moves),
    stacked: prices.stacked.filter((part) => part.moves),
    known: prices.known.map(cut),
    ahead: prices.ahead.map(cut),
    predicted: prices.predicted.flatMap((prediction) => {
      const slot = slotAt(prices.known, prediction.start);
      return slot ? [{ ...prediction, total: prediction.total - rest(slot) }] : [];
    })
  };
}
function slotAt(slots, at) {
  return slots.find((slot) => slot.start <= at && at < slot.end);
}
function range(known, now, past, future, zone) {
  const base = underWay(known, now, zone);
  const end = known.at(-1)?.end ?? base;
  const from = Math.max(base - past * HOUR_MS3, known[0]?.start ?? base);
  const to = future === void 0 ? end : Math.min(base + future * HOUR_MS3, end);
  return { from: Math.min(from, base), to: Math.max(to, base + HOUR_MS3) };
}
function underWay(known, now, zone) {
  return Math.min(periodStart("hour", now, zone), slotAt(known, now)?.start ?? Infinity);
}
function within(slots, from, to) {
  return slots.filter((slot) => slot.end > from && slot.start < to);
}
function matched(prices, from, to) {
  return within(prices.predicted, from, to).filter((prediction) => within(prices.known, prediction.start, prediction.end).length).map((prediction) => ({ ...prediction, start: Math.max(prediction.start, from), end: Math.min(prediction.end, to) }));
}
function predictedSlots(prices, from) {
  const movers = prices.parts.filter((part) => part.moves);
  return matched(prices, from, Infinity).map(({ start, end, total: total2 }) => {
    const slots = within(prices.known, start, end);
    const difference = total2 - meanPrice(slots, (slot) => slot.total);
    const shown2 = Object.fromEntries(prices.parts.map((part) => [part.id, meanPrice(slots, (slot) => slot.prices[part.id] ?? 0)]));
    for (const part of movers) {
      shown2[part.id] += difference / movers.length;
    }
    return { start, end, total: total2, whole: meanPrice(slots, (slot) => slot.whole) + difference, prices: shown2 };
  });
}
function meanMiss(prices, from, to) {
  let sum2 = 0;
  let length = 0;
  for (const prediction of matched(prices, from, to)) {
    const slots = within(prices.known, prediction.start, prediction.end).map((slot) => ({
      total: slot.total,
      length: Math.min(slot.end, prediction.end) - Math.max(slot.start, prediction.start)
    }));
    const covered = slots.reduce((all, slot) => all + slot.length, 0);
    const mean = slots.reduce((all, slot) => all + slot.total * slot.length, 0) / covered;
    sum2 += Math.abs(prediction.total - mean) * covered;
    length += covered;
  }
  return length ? sum2 / length : void 0;
}
function meanPrice(slots, price) {
  const length = slots.reduce((sum2, slot) => sum2 + slot.end - slot.start, 0);
  return slots.reduce((sum2, slot) => sum2 + price(slot) * (slot.end - slot.start), 0) / length;
}
function stretches(slots, length) {
  const found = {};
  let last = 0;
  for (let first = 0; first < slots.length; first++) {
    last = Math.max(last, first);
    while (last < slots.length - 1 && slots[last].end - slots[first].start < length && slots[last + 1].start === slots[last].end) {
      last++;
    }
    if (slots[last].end - slots[first].start < length) {
      continue;
    }
    const held = slots.slice(first, last + 1);
    const stretch = { start: held[0].start, end: slots[last].end, slots: held, mean: meanPrice(held, (slot) => slot.total) };
    if (!found.cheapest || stretch.mean < found.cheapest.mean - 1e-9) {
      found.cheapest = stretch;
    }
    if (!found.dearest || stretch.mean > found.dearest.mean + 1e-9) {
      found.dearest = stretch;
    }
  }
  return found;
}
function medianPrice(slots, price) {
  const sorted = [...slots].sort((a3, b3) => price(a3) - price(b3));
  const half = sorted.reduce((sum2, slot) => sum2 + slot.end - slot.start, 0) / 2;
  let passed = 0;
  for (const [index, slot] of sorted.entries()) {
    passed += slot.end - slot.start;
    if (Math.abs(passed - half) < 1 && sorted[index + 1]) {
      return (price(slot) + price(sorted[index + 1])) / 2;
    }
    if (passed > half) {
      return price(slot);
    }
  }
  return NaN;
}
var MINUTE_MS = 6e4;
var STRETCHES = [15, 30, 45, 60, 90, 120, 150, 180, 240, 300, 360, 480, 600, 720];
function stretchSteps(slots) {
  if (!slots.length) {
    return [];
  }
  const slot = Math.max(...slots.map((one) => one.end - one.start)) / MINUTE_MS;
  const room = (slots.at(-1).end - slots[0].start) / MINUTE_MS;
  const steps = STRETCHES.filter((minutes) => minutes % slot === 0 && minutes <= room);
  return steps.length ? steps : [slot];
}
function sortedThresholds(thresholds) {
  return (thresholds ?? []).filter((threshold) => Number.isFinite(threshold?.value)).sort((a3, b3) => a3.value - b3.value);
}
function thresholdColor(sorted, price) {
  const reached = sorted.filter((threshold) => price >= threshold.value).at(-1) ?? sorted[0];
  const color = reached?.color || "primary";
  return /^[a-z-]+$/.test(color) ? `var(--${color}-color)` : color;
}
function shade(color, place) {
  const share = Math.max(Math.round(100 * 0.6 ** place), 20);
  return place ? `color-mix(in srgb, ${color} ${share}%, var(--card-background-color, #fff))` : color;
}
function priceDigits(slots) {
  const most = Math.max(0, ...slots.map((slot) => Math.abs(slot.total)));
  return most < 1 ? 4 : most < 10 ? 3 : 2;
}

// src/price-editor.ts
var DEFAULTS2 = {
  ...Object.fromEntries(PRICE_PARTS.map((part) => [part, showsPart(void 0, part)])),
  layout: "full",
  icon_mode: "auto",
  icon_color: true,
  chart_rows: DEFAULT_PRICE_ROWS,
  prediction_rows: DEFAULT_PREDICTION_ROWS,
  hours_past: DEFAULT_HOURS_PAST,
  hours_future: DEFAULT_HOURS_FUTURE,
  scope: "all",
  color_by: "elements",
  split_thresholds: false,
  grey_others: false,
  show_known_prices: true
};
var UtilityPriceCardEditor = class extends SiteEditor {
  constructor() {
    super(...arguments);
    this.typed = [
      "title",
      "chart_rows",
      "prediction_rows",
      "hours_past",
      "hours_future",
      "prediction_days",
      "price_soft_max"
    ];
  }
  elements() {
    const site = this.site;
    return site?.elements.filter((element) => Boolean(element.income) === sells(site)) ?? [];
  }
  /** The parts the settings leave something to show for, in the card's order. */
  offered() {
    const { config, site } = this;
    if (config.layout === "line") {
      return ["show_cheapest"];
    }
    const charts = showsCharts(config);
    return PRICE_PARTS.filter(
      (part) => part === "show_split" ? this.splits() && (!charts || splitsBars(config)) : part === "show_price_legend" || part === "show_match" ? charts : part === "show_toggle" ? !site || this.moved().length > 0 && this.moved().length < this.elements().length : part === "show_stepper" ? showsPart(config, "show_cheapest") || showsPart(config, "show_dearest") : true
    );
  }
  moved() {
    return this.elements().filter((element) => this.site?.items.some((item) => item.element === element.id && item.kind === "sensor"));
  }
  /** Whether there is something to split. A card that only ever shows the changing price has nothing when one element makes it. */
  splits() {
    const moved = this.moved();
    const changing = this.config.scope === "changing" && !showsPart(this.config, "show_toggle") && moved.length > 0;
    return !this.site || (changing ? moved : this.elements()).length > 1;
  }
  data() {
    const { config } = this;
    return {
      ...DEFAULTS2,
      ...config,
      icon_mode: iconModeOf(config),
      stretch_minutes: String(config.stretch_minutes ?? DEFAULT_STRETCH),
      prediction_start: predictionStart(config),
      shown: this.offered().filter((part) => showsPart(config, part))
    };
  }
  schema(text) {
    const { config, site } = this;
    const line2 = config.layout === "line";
    const elements = this.elements();
    const charts = !line2 && showsCharts(config);
    const known = !line2 && showsPart(config, "show_chart");
    const prediction = !line2 && showsPart(config, "show_prediction");
    const splits = this.splits();
    const tiles = !line2 || showsPart(config, "show_cheapest");
    const lasting = (minutes) => [
      minutes >= 60 ? text("card.hours").replace("{number}", String(Math.floor(minutes / 60))) : "",
      minutes % 60 ? text("card.minutes").replace("{number}", String(minutes % 60)) : ""
    ].filter(Boolean).join(" ");
    return [
      layoutField(PRICE_LAYOUTS, text),
      ...siteFields(config, text, config.color_by === "thresholds"),
      shownField(this.offered(), (part) => text(`editor.${part}`)),
      dropdown("scope", SCOPES, text),
      ...known ? [numberField("chart_rows", CHART_ROWS[0], CHART_ROWS.at(-1)), numberField("hours_past", 0, 168, 1, "h")] : [],
      // The tiles are counted from the same hours, with the chart or without.
      ...known || tiles ? [numberField("hours_future", 1, 168, 1, "h")] : [],
      ...tiles && (showsPart(config, "show_cheapest") || showsPart(config, "show_dearest")) ? [
        {
          name: "stretch_minutes",
          required: true,
          selector: {
            select: {
              mode: "dropdown",
              options: STRETCHES.map((minutes) => ({ value: String(minutes), label: lasting(minutes) }))
            }
          }
        }
      ] : [],
      ...prediction ? [
        numberField("prediction_rows", PREDICTION_ROWS[0], PREDICTION_ROWS.at(-1)),
        dropdown(
          "prediction_start",
          PREDICTION_STARTS.filter((value) => value !== "chart_end" || known),
          text
        ),
        ...predictionStart(config) === "now" ? [{ name: "show_known_prices", selector: { boolean: {} } }] : [],
        numberField("prediction_days", 1, 31)
      ] : [],
      ...charts ? [numberField("price_soft_max", 0, void 0, "any", site?.price_unit)] : [],
      dropdown("color_by", COLOR_BY, text),
      ...config.color_by === "thresholds" ? [
        {
          name: "thresholds",
          selector: {
            object: {
              multiple: true,
              label_field: "value",
              fields: {
                value: {
                  label: text("editor.threshold_value"),
                  required: true,
                  selector: { number: { step: "any", mode: "box" } }
                },
                color: { label: text("editor.threshold_color"), required: true, selector: { ui_color: {} } }
              }
            }
          }
        },
        ...elements.length > 1 ? [
          {
            name: "threshold_element",
            selector: {
              select: {
                mode: "dropdown",
                options: elements.map((element) => ({ value: element.id, label: element.name }))
              }
            }
          }
        ] : [],
        ...splits && charts ? [{ name: "split_thresholds", selector: { boolean: {} } }] : [],
        ...splits && charts && config.split_thresholds ? [{ name: "grey_others", selector: { boolean: {} } }] : []
      ] : site && elements.length && charts ? [colorFields(site, elements, text)] : []
    ];
  }
  configFrom(config) {
    partsFromTicks(config, this.offered());
    if (config.site !== this.config.site) {
      delete config.colors;
      delete config.threshold_element;
    }
    config.stretch_minutes = Number(config.stretch_minutes);
    for (const key of ["prediction_days", "price_soft_max"]) {
      if (!(Number(config[key]) > 0)) {
        delete config[key];
      }
    }
    const after = config;
    const untouched = !this.config.prediction_start && config.prediction_start === predictionStart(this.config);
    if (untouched || predictionStart(after) === predictionStart({ ...after, prediction_start: void 0 })) {
      delete config.prediction_start;
    }
    tidy(config, { ...DEFAULTS2, stretch_minutes: DEFAULT_STRETCH });
    return after;
  }
};
if (!customElements.get("utility-price-card-editor")) {
  customElements.define("utility-price-card-editor", UtilityPriceCardEditor);
}

// src/utility-price-card.ts
var TICK_MS = 6e4;
var DENSE_FROM = 150;
var MINUTE_MS2 = 6e4;
var BEYOND = 100;
var DASH = "\u2013";
var REMOVED_OPTIONS2 = ["show_tiles"];
var UtilityPriceCard = class extends SiteCard {
  constructor() {
    super(...arguments);
    this.now = Date.now();
    this.asked = 0;
  }
  static getConfigElement() {
    return document.createElement("utility-price-card-editor");
  }
  static getStubConfig(hass) {
    return firstSite(hass);
  }
  setConfig(config) {
    if (!config) {
      this.fail("invalid_configuration");
    }
    this.checkShared(config, PRICE_LAYOUTS, REMOVED_OPTIONS2, rowsFor(priceHeight(config, { both: false, predicted: false }, "least")));
    if (!validChartRows(config.prediction_rows, PREDICTION_ROWS)) {
      this.fail("invalid_option", ["prediction_rows"]);
    }
    if (config.stretch_minutes != null && !STRETCHES.includes(config.stretch_minutes)) {
      this.fail("invalid_stretch");
    }
    if ([config.hours_past, config.hours_future].some((hours) => hours != null && !(Number.isFinite(hours) && hours >= 0))) {
      this.fail("invalid_hours");
    }
    if (config.prediction_days != null && !(Number.isInteger(config.prediction_days) && config.prediction_days > 0)) {
      this.fail("invalid_prediction_days");
    }
    if (config.price_soft_max != null && !(Number.isFinite(config.price_soft_max) && config.price_soft_max > 0)) {
      this.fail("invalid_price_soft_max");
    }
    if (config.prediction_start != null && !PREDICTION_STARTS.includes(config.prediction_start)) {
      this.fail("invalid_prediction_start");
    }
    if (config.color_by != null && !COLOR_BY.includes(config.color_by)) {
      this.fail("invalid_color_by");
    }
    if (config.icon_color != null && typeof config.icon_color !== "boolean") {
      this.fail("invalid_option", ["icon_color"]);
    }
    if (config.scope != null && !SCOPES.includes(config.scope)) {
      this.fail("invalid_scope");
    }
    if (config.thresholds != null && !Array.isArray(config.thresholds)) {
      this.fail("invalid_thresholds");
    }
    if (config.site !== this.config?.site) {
      this.site = void 0;
      this.rows = void 0;
      this.failed = void 0;
      this.pointed = void 0;
    }
    if (config.scope !== this.config?.scope) {
      this.picked = void 0;
    }
    if (config.stretch_minutes !== this.config?.stretch_minutes) {
      this.length = void 0;
    }
    this.config = config.title == null ? config : { ...config, title: String(config.title) };
  }
  connectedCallback() {
    super.connectedCallback();
    this.now = Date.now();
    this.timer = window.setInterval(() => {
      this.now = Date.now();
      if (this.failed || this.now - this.asked >= PRICES_MS) {
        void this.read();
      }
    }, TICK_MS);
  }
  disconnectedCallback() {
    super.disconnectedCallback();
    window.clearInterval(this.timer);
    this.pointed = void 0;
    this.hovered = void 0;
  }
  willUpdate(changed) {
    const before = changed.get("config");
    if (changed.has("config") && before?.site !== this.config?.site || changed.has("hass") && !changed.get("hass")) {
      void this.read();
    }
  }
  adopt(other) {
    this.site = other.site;
    this.rows = other.rows;
  }
  touchedElsewhere() {
    this.pointed = void 0;
  }
  // ---- Height ----
  /** What of the site decides the card's parts. Until it has been read, it is taken to have them all. */
  kind() {
    const { site, rows } = this;
    if (!site || !rows) {
      return { both: true, predicted: true };
    }
    return { both: hasBoth(readPrices(site, rows)), predicted: rows.ahead.length > 0 || rows.predicted.length > 0 };
  }
  ownHeight() {
    return priceHeight(this.config ?? {}, this.kind());
  }
  leastHeight() {
    return priceHeight(this.config ?? {}, this.kind(), "least");
  }
  measure() {
    super.measure();
    this.spread(this.ownHeight());
  }
  // ---- Data ----
  async read() {
    const hass = this.hass;
    const entry = this.config?.site;
    if (!hass?.callWS || !entry || !this.isConnected) {
      return;
    }
    const read2 = ++this.reads;
    this.asked = Date.now();
    try {
      const [site, rows] = await Promise.all([
        hass.callWS({ type: `${DOMAIN}/site`, entry_id: entry }),
        hass.callWS({ type: `${DOMAIN}/prices`, entry_id: entry })
      ]);
      if (read2 !== this.reads) {
        return;
      }
      this.site = site;
      this.rows = rows;
      this.failed = void 0;
      this.now = Date.now();
    } catch (error) {
      if (read2 !== this.reads) {
        return;
      }
      const missing = error?.code === "not_found";
      this.failed = missing ? "not_found" : "unavailable";
      if (missing) {
        this.rows = void 0;
      }
    }
  }
  shown(site, rows) {
    const config = this.config;
    const everything = readPrices(site, rows, config.colors);
    if (!everything.known.length) {
      return void 0;
    }
    const both = hasBoth(everything);
    const scope = (both && showsPart(config, "show_toggle") ? this.picked : void 0) ?? config.scope ?? "all";
    const prices = both && scope === "changing" ? changingOnly(everything) : everything;
    const { known } = prices;
    const { from, to } = range(
      known,
      this.now,
      config.hours_past ?? DEFAULT_HOURS_PAST,
      config.hours_future ?? DEFAULT_HOURS_FUTURE,
      this.zone()
    );
    const left = within(known, this.now, to);
    const steps = stretchSteps(left);
    const asked = this.length ?? config.stretch_minutes ?? DEFAULT_STRETCH;
    const length = steps.find((minutes) => minutes >= asked) ?? steps.at(-1) ?? asked;
    const { cheapest, dearest } = stretches(left, length * MINUTE_MS2);
    const price = (of) => left.length ? of(left, (slot) => slot.total) : void 0;
    const end = known.at(-1).end;
    return {
      site,
      prices,
      both,
      scope,
      digits: priceDigits([...everything.known, ...everything.ahead]),
      current: slotAt(known, this.now),
      from,
      to,
      slots: within(known, from, to),
      left,
      ended: end <= this.now ? end : void 0,
      steps,
      length,
      figures: {
        cheapest: { price: cheapest?.mean, slots: cheapest?.slots ?? [], stretch: cheapest },
        mean: { price: price(meanPrice), slots: left },
        median: { price: price(medianPrice), slots: left },
        dearest: { price: dearest?.mean, slots: dearest?.slots ?? [], stretch: dearest }
      }
    };
  }
  // ---- The layouts ----
  render() {
    if (!this.hass || !this.config) {
      return A;
    }
    const shown2 = this.site && this.rows ? this.shown(this.site, this.rows) : void 0;
    return this.card(this.isLine() ? this.row(shown2) : this.full(shown2), shown2 ? void 0 : this.unpriced());
  }
  /** Why there are no prices to show. Nothing while they are read. */
  unpriced() {
    return this.rows && !this.site?.items.some((item) => item.kind === "sensor") ? { kind: "missing", text: "no_price_sensor" } : this.rows ? { kind: "unavailable", text: "no_prices" } : this.trouble("no_prices");
  }
  row(shown2) {
    if (!shown2) {
      return this.line(DASH, []);
    }
    const { current, figures, site } = shown2;
    const { stretch } = figures.cheapest;
    return this.line(
      b2`<span style=${this.tint(current)}>${this.price(shown2, current?.total)}</span> ${site.price_unit}`,
      stretch && showsPart(this.config, "show_cheapest") ? [
        {
          long: `${this.tileName("cheapest", shown2.length).toLocaleLowerCase(this.language())} ${this.slotLabel(stretch)}`,
          short: this.slotStart(stretch),
          icon: "mdi:arrow-down"
        }
      ] : [],
      this.iconColor(current)
    );
  }
  full(shown2) {
    const config = this.config;
    const current = shown2?.current;
    const toggled = showsPart(config, "show_toggle") && (shown2?.both ?? true);
    return b2`${this.head(
      showsPart(config, "show_current") ? this.tappable(
        this.sensor("site_price"),
        b2`<span style=${this.tint(current)}>${this.price(shown2, current?.total)}</span>
                              <small>${shown2?.site.price_unit}</small>`,
        "big"
      ) : A,
      this.iconColor(current)
    )}
            <div class="look-sub">${this.told(shown2)}</div>
            ${toggled ? segments(
      (shown2 ? SCOPES : []).map((value) => ({
        value,
        name: value === "all" ? this.text("card.whole_price") : this.movers(shown2),
        icon: value === "all" ? "mdi:sigma" : "mdi:chart-line-variant"
      })),
      shown2?.scope,
      (value) => {
        this.picked = value;
        this.pointed = void 0;
      }
    ) : A}
            ${this.charts(shown2)}`;
  }
  movers(shown2) {
    return readPrices(shown2.site, this.rows).parts.filter((part) => part.moves).map((part) => part.name).join(", ");
  }
  /**
   * The line under the title: the time the price now is for, and with it the whole price when only the changing one is
   * shown, or the price by element. Once the known prices have ended, it says so.
   */
  told(shown2) {
    if (!shown2) {
      return DASH;
    }
    const { current, prices, site } = shown2;
    if (shown2.ended !== void 0) {
      const time = this.format(shown2.ended, { day: "numeric", month: "numeric", hour: "numeric", minute: "2-digit" });
      return this.text("card.prices_ended").replace("{time}", time);
    }
    if (!current) {
      return DASH;
    }
    const price = (value) => b2`<b>${this.price(shown2, value)}</b>`;
    const more = shown2.both && shown2.scope === "changing" ? b2` · ${this.text("card.whole_price").toLocaleLowerCase(this.language())} ${price(current.whole)} ${site.price_unit}` : showsSplit(this.config) && prices.parts.length > 1 ? prices.parts.map((part) => b2` · ${part.name} ${price(current.prices[part.id] ?? 0)}`) : A;
    return b2`<span title=${site.price_unit}>${this.times(current)}${more}</span>`;
  }
  /** The chart of known prices, the tiles under it and the prediction's chart. */
  charts(shown2) {
    const config = this.config;
    const charted = showsPart(config, "show_chart");
    const predicted = showsPart(config, "show_prediction") && this.kind().predicted;
    const rows = (set, preferred) => chartHeight(set ?? preferred);
    const knownHeight = rows(config.chart_rows, DEFAULT_PRICE_ROWS);
    const aheadHeight = rows(config.prediction_rows, DEFAULT_PREDICTION_ROWS);
    if (!shown2) {
      return b2`${charted ? this.empty("known", knownHeight) : A} ${hasStepper(config) ? this.stepper() : A}
            ${this.tiles()} ${predicted ? this.empty("ahead", aheadHeight) : A}`;
    }
    const { prices, from, to } = shown2;
    const knownEnd = prices.known.at(-1).end;
    const start = predictionStart(config);
    const begin = start === "now" ? underWay(prices.known, this.now, this.zone()) : start === "chart_end" ? to : knownEnd;
    const knownToo = start !== "now" || (config.show_known_prices ?? true);
    const left = shown2.ended !== void 0 ? [] : knownToo ? within(prices.known, begin, Infinity) : predictedSlots(prices, begin);
    const all = [...left, ...prices.ahead];
    const aheadFrom = left.length && knownToo ? begin : all[0]?.start;
    const ahead = predicted ? this.limited(all, aheadFrom) : [];
    const known = knownToo ? ahead.filter((slot) => left.includes(slot)) : [];
    const boundary = known.at(-1)?.end;
    const match = showsPart(config, "show_match");
    const predictions = match ? matched(prices, from, to) : [];
    const further = match && boundary !== void 0 ? matched(prices, aheadFrom, boundary) : [];
    const miss = predictions.length || further.length ? meanMiss(prices, from, Math.max(to, boundary ?? to)) : void 0;
    const legend = showsPart(config, "show_price_legend") ? this.legend(shown2, charted && predictions.length > 0 || further.length > 0, predicted ? void 0 : miss) : A;
    return b2`${charted ? this.chart("known", knownHeight, shown2, shown2.slots, predictions, from, to, legend) : A}
        ${hasStepper(config) ? this.stepper(shown2) : A} ${this.tiles(shown2)}
        ${!predicted ? A : ahead.length ? this.chart(
      "ahead",
      aheadHeight,
      shown2,
      ahead,
      further,
      aheadFrom,
      ahead.at(-1).end,
      charted ? A : legend,
      boundary,
      miss
    ) : this.empty("ahead", aheadHeight, this.text("card.no_prediction"))}`;
  }
  /** A chart's frame with nothing in it, while the prices are read or there is no prediction. */
  empty(name, height, text) {
    return b2`<div class="chart ${name}" style="flex-basis: ${height}px">
            ${name === "ahead" ? this.chartHeading(this.text("card.prediction")) : A}
            <div class="frame">
                <div class="look-plot">
                    ${text ? nothingToShow("mdi:cloud-off-outline", text, { middle: true, beside: this.low }) : A}
                </div>
            </div>
            <div class="axis"></div>
        </div>`;
  }
  chartHeading(name, miss) {
    const [before, after] = this.text("card.miss").split("{price}");
    return b2`<div class="chart-heading">
            <span>${name}</span>${miss === void 0 ? A : b2`<span>${before}<b>${miss}</b>${after}</span>`}
        </div>`;
  }
  // ---- The tiles ----
  /** The buttons that change the length the cheapest and the most expensive time are looked for at. */
  stepper(shown2) {
    const at = shown2 ? shown2.steps.indexOf(shown2.length) : -1;
    const button = (by, icon, key) => {
      const next = at < 0 ? void 0 : shown2.steps[at + by];
      return b2`<button
                type="button"
                ?disabled=${next === void 0}
                title=${this.text(key)}
                aria-label=${this.text(key)}
                @click=${() => this.length = next}
            >
                <ha-icon .icon=${icon}></ha-icon>
            </button>`;
    };
    return b2`<div class="length">
            <span>${this.text("card.length")}</span>
            <div class="stepper">
                ${button(-1, "mdi:minus", "card.shorter")}<b>${this.lasting(shown2?.length ?? this.config.stretch_minutes ?? DEFAULT_STRETCH)}</b>${button(1, "mdi:plus", "card.longer")}
            </div>
        </div>`;
  }
  tiles(shown2) {
    const tiles = tilesOf(this.config);
    return tiles.length ? b2`<div class="tiles of-${tiles.length} ${showsCharts(this.config) ? "" : "alone"}">
                  ${tiles.map((tile) => this.tile(tile, shown2))}
              </div>` : A;
  }
  tileName(tile, length) {
    return this.text(`card.${tile}`).replace("{length}", this.lasting(length));
  }
  /** A figure of the prices from now to the chart's end. With the chart, the tile lights what it tells of there. */
  tile(tile, shown2) {
    const figure = shown2?.figures[tile];
    const name = this.tileName(tile, shown2?.length ?? this.config.stretch_minutes ?? DEFAULT_STRETCH);
    const when = !figure?.slots.length ? DASH : figure.stretch ? this.slotLabel(figure.stretch) : this.text("card.until").replace("{time}", this.slotStart({ start: shown2.left.at(-1).end, end: shown2.left.at(-1).end }));
    const color = figure?.slots.length && this.tinted() ? `color: ${thresholdColor(
      sortedThresholds(this.config?.thresholds),
      meanPrice(figure.slots, (slot) => this.judgedPrice(slot))
    )}` : A;
    const content = b2`<span class="tile-name" title=${name}>${name}</span>
            <span class="tile-value"
                ><span style=${color}>${this.price(shown2, figure?.price)}</span><small>${shown2?.site.price_unit}</small></span
            >
            <span class="tile-when" title=${when}>${when}</span>`;
    if (!showsPart(this.config, "show_chart") || figure?.price === void 0) {
      return b2`<div class="tile">${content}</div>`;
    }
    const pinned = this.pinned === tile;
    return b2`<button
            type="button"
            class="tile ${pinned ? "on" : ""}"
            aria-pressed=${pinned}
            @pointerenter=${(event) => event.pointerType !== "touch" && (this.hovered = tile)}
            @pointerleave=${() => this.hovered = void 0}
            @click=${() => {
      this.pinned = pinned ? void 0 : tile;
      this.hovered = void 0;
    }}
        >
            ${content}
        </button>`;
  }
  /** What the tile hovered or pressed lights in the chart. */
  lit(shown2) {
    const tile = this.hovered ?? this.pinned;
    return tile && tilesOf(this.config).includes(tile) ? shown2.figures[tile] : void 0;
  }
  // ---- The charts ----
  /** The prediction's chart's first days from its start on, as many as are set. */
  limited(ahead, from = ahead[0]?.start) {
    const days = this.config?.prediction_days;
    if (!days || !ahead.length) {
      return ahead;
    }
    const end = shift("day", periodStart("day", from, this.zone()), days, this.zone());
    return ahead.filter((slot) => slot.start < end);
  }
  /** Whether there are thresholds to colour the figures by. */
  tinted() {
    return this.config?.color_by === "thresholds" && sortedThresholds(this.config.thresholds).length > 0;
  }
  /** The icon's colour, by the threshold the price now reaches. */
  iconColor(current) {
    return current && this.tinted() && this.config?.icon_color !== false ? this.threshold(current) : void 0;
  }
  /** The colour of a figure of one slot. */
  tint(slot) {
    return slot && this.tinted() ? `color: ${this.threshold(slot)}` : A;
  }
  /** A chart's scale of round steps. */
  scale(prices, slots, predictions, legend) {
    const high = (slot) => Math.max(slot.total, this.stack(prices, slot).up);
    const low = (slot) => Math.min(slot.total, -this.stack(prices, slot).down);
    const top = Math.max(this.config.price_soft_max ?? 0, ...slots.map(high), ...predictions.map((prediction) => prediction.total));
    const bottom = Math.max(0, ...slots.map((slot) => -low(slot)), ...predictions.map((prediction) => -prediction.total));
    const step = niceUp((top + bottom) / 3);
    const clear = legend ? (top + bottom) / (1 - Math.min(this.headroom, LEGEND_SHARE)) - bottom : 0;
    const end = Math.max(step ? Math.ceil(top / step - 1e-9) * step : 0, clear);
    const above = step ? Math.floor(end / step + 1e-9) : 0;
    const below = step ? Math.floor(bottom / step + 1e-9) : 0;
    const ticks = Array.from({ length: above + below + 1 }, (_2, index) => above - index);
    return { step, end, bottom, ticks };
  }
  chart(name, height, shown2, slots, predictions, from, to, legend, boundary, miss) {
    const { prices, site } = shown2;
    const { step, end, bottom, ticks } = this.scale(prices, slots, predictions, legend !== A);
    const numbers2 = step ? ticks.filter((tick) => tick !== 0) : [];
    const span = end + bottom || 1;
    const place = (value) => (end - value) / span * 100;
    const covered = legend === A ? 0 : this.covered * 100;
    const told = numbers2.filter((tick) => !covered || place(tick * step) >= covered);
    const edge = (tick) => place(tick * step) < 0.01 || place(tick * step) > 99.99;
    const across = (at) => (at - from) / (to - from) * 1e3;
    const gap = slots.length < DENSE_FROM ? 0.16 : 0;
    const pointed = this.pointed?.chart === name ? slots.find((slot) => slot.start === this.pointed.start) : void 0;
    const lit = name === "known" ? this.lit(shown2) : void 0;
    const { stretch } = lit ?? {};
    const mixed = boundary !== void 0 && boundary < to;
    const guesses = name === "ahead" && (boundary === void 0 || mixed);
    const band = (slot, kind) => {
      const start = across(Math.max(slot.start, from));
      return w`<rect class=${kind} x=${start} y="0" height="100" width=${across(Math.min(slot.end, to)) - start} />`;
    };
    return b2`<div class="chart ${name} ${mixed ? "mixed" : ""}" style="flex-basis: ${height}px">
            ${name === "ahead" ? this.chartHeading(
      this.text(guesses ? "card.prediction" : "card.price_chart"),
      miss === void 0 ? void 0 : `${this.price(shown2, miss)} ${site.price_unit}`
    ) : A}
            <div class="frame">
                <div
                    class="look-plot plot"
                    role="img"
                    aria-label=${this.text(guesses ? "card.prediction_chart" : "card.price_chart")}
                    @pointerdown=${(event) => this.point(event, name, slots, from, to)}
                    @pointermove=${(event) => this.point(event, name, slots, from, to)}
                    @pointerleave=${(event) => {
      if (event.pointerType !== "touch") {
        this.pointed = void 0;
      }
    }}
                >
                    <svg viewBox="0 0 1000 100" preserveAspectRatio="none" aria-hidden="true">
                        ${mixed ? w`<rect class="settled" x=${-BEYOND} y="0" width=${BEYOND + across(boundary)} height="100" />` : A}
                        ${ticks.filter((tick) => !edge(tick)).map((tick) => {
      const y3 = place(tick * step);
      return w`<line class="grid ${tick === 0 ? "zero" : ""}" x1=${-BEYOND} x2=${1e3 + BEYOND} y1=${y3} y2=${y3} />`;
    })}
                        ${this.midnights(from, to).map(
      (at) => w`<line class="midnight" x1=${across(at)} x2=${across(at)} y1="0" y2="100" />`
    )}
                        ${stretch ? band(stretch, "lit") : A}
                        ${slots.map((slot) => {
      const left = across(Math.max(slot.start, from));
      const whole = across(Math.min(slot.end, to)) - left;
      const start = left + whole * gap / 2;
      const width = whole * (1 - gap);
      const dim = stretch ? slot.start < stretch.start || slot.start >= stretch.end ? "dim" : "" : name === "known" && slot.end <= this.now ? "past" : "";
      const guess = name === "ahead" && slot.start >= (boundary ?? from);
      return w`<g class="${dim} ${guess ? "guess" : ""} ${gap ? "" : "dense"}">${this.bar(prices, slot, start, width, place)}</g>`;
    })}
                        ${pointed ? band(pointed, "pointed") : A} ${this.predictedLine(predictions, across, place)}
                        ${lit && !stretch && lit.price !== void 0 ? w`<line class="level" x1=${-BEYOND} x2=${1e3 + BEYOND} y1=${place(lit.price)} y2=${place(lit.price)} />` : A}
                        ${mixed ? w`<line class="boundary" x1=${across(boundary)} x2=${across(boundary)} y1="0" y2="100" />` : A}
                        ${this.now >= from && this.now < to ? w`<line class="now-line" x1=${across(this.now)} x2=${across(this.now)} y1="0" y2="100" />` : A}
                    </svg>
                    <div class="numbers" aria-hidden="true">
                        <i
                            data-room=${numbersRoom(
      numbers2.map((tick) => this.number(tick * step, decimals(step))),
      site.price_unit
    )}
                        ></i>
                        ${told.map((tick, index) => b2`<span class="look-plate" style="top: ${`min(${place(tick * step)}%, 100% - ${NUMBER_HEIGHT + 2 * NUMBER_GAP}px)`}">${this.number(tick * step, decimals(step))}${index ? A : ` ${site.price_unit}`}</span>`)}
                    </div>
                    ${legend}
                </div>
                ${pointed ? this.tip(guesses && pointed.start >= (boundary ?? from), shown2, pointed, predictions, from, across((pointed.start + pointed.end) / 2) / 1e3) : A}
            </div>
            <div class="axis" aria-hidden="true">
                ${this.axis(from, to).filter((tick) => labelFits(across(tick.at) / 1e3, tick.label)).map((tick) => b2`<span style="left: ${across(tick.at) / 10}%">${tick.label}</span>`)}
            </div>
        </div>`;
  }
  /** How far a bar's parts reach over and under zero. Unsplit, it is the total alone. */
  stack(prices, slot) {
    if (!splitsBars(this.config)) {
      return { up: Math.max(slot.total, 0), down: Math.max(-slot.total, 0) };
    }
    const values = prices.stacked.map((part) => slot.prices[part.id] ?? 0);
    return {
      up: values.reduce((sum2, value) => sum2 + Math.max(value, 0), 0),
      down: values.reduce((sum2, value) => sum2 + Math.max(-value, 0), 0)
    };
  }
  /** A part's colour in a slot's bar. */
  color(prices, slot, part) {
    if (this.config?.color_by !== "thresholds") {
      return part.color;
    }
    const judged = this.judged(prices);
    const others = prices.parts.filter((other) => !judged.includes(other));
    if (this.config.grey_others && others.includes(part)) {
      return shade("var(--secondary-text-color)", others.indexOf(part) + 1);
    }
    const place = this.config.grey_others ? judged.indexOf(part) : prices.parts.indexOf(part);
    return shade(this.threshold(slot), place);
  }
  /** The parts the thresholds judge: the element chosen, otherwise the ones a price sensor moves, as the rest hardly change. */
  judged(prices) {
    const chosen = prices.parts.filter((part) => part.id === this.config?.threshold_element);
    return chosen.length ? chosen : prices.parts.filter((part) => part.moves);
  }
  /** The threshold's colour of a slot, by the element chosen or by the site's whole price, whatever is shown of it. */
  threshold(slot) {
    return thresholdColor(sortedThresholds(this.config?.thresholds), this.judgedPrice(slot));
  }
  judgedPrice(slot) {
    const judged = this.config?.threshold_element;
    return judged && judged in slot.prices ? slot.prices[judged] : slot.whole;
  }
  bar(prices, slot, x2, width, place) {
    const rect = (low, high, color) => w`<rect x=${x2} width=${width} y=${place(high)} height=${place(low) - place(high)} style="fill: ${color}" />`;
    if (!splitsBars(this.config)) {
      const color = this.threshold(slot);
      return [rect(Math.min(slot.total, 0), Math.max(slot.total, 0), color)];
    }
    let up = 0;
    let down = 0;
    const rects = prices.stacked.map((part) => {
      const value = slot.prices[part.id] ?? 0;
      const color = this.color(prices, slot, part);
      if (value >= 0) {
        up += value;
        return rect(up - value, up, color);
      }
      down += value;
      return rect(down, down - value, color);
    });
    const y3 = place(slot.total);
    return up > 0 && down < 0 ? [...rects, w`<line class="net" x1=${x2} x2=${x2 + width} y1=${y3} y2=${y3} />`] : rects;
  }
  /** What was predicted, as steps, broken where a stretch has no prediction. */
  predictedLine(predictions, across, place) {
    if (!predictions.length) {
      return A;
    }
    let end;
    const path = predictions.map((prediction) => {
      const y3 = place(prediction.total).toFixed(2);
      const step = `${end === prediction.start ? "L" : "M"}${across(prediction.start).toFixed(2)} ${y3}L${across(prediction.end).toFixed(2)} ${y3}`;
      end = prediction.end;
      return step;
    }).join("");
    return w`<path class="predicted-edge" d=${path} /><path class="predicted" d=${path} />`;
  }
  tip(guess, shown2, slot, predictions, from, across) {
    const { prices, site } = shown2;
    const price = (value) => `${this.price(shown2, value)} ${site.price_unit}`;
    const predicted = slotAt(predictions, Math.max(slot.start, from));
    const difference = predicted ? slot.total - predicted.total : 0;
    const side = across < 0.5 ? `left: ${across * 100 + 2}%` : `right: ${(1 - across) * 100 + 2}%`;
    return b2`<div class="look-tip tip" style=${side} aria-hidden="true">
            <b>${this.slotLabel(slot, true)}</b>
            ${prices.parts.length > 1 ? prices.parts.map(
      (part) => b2`<span
                                  ><span
                                      >${splitsBars(this.config) ? b2`<i class="dot" style="background: ${this.color(prices, slot, part)}"></i>` : A}${part.name}</span
                                  ><span>${price(slot.prices[part.id] ?? 0)}</span></span
                              >`
    ) : A}
            <span class=${prices.parts.length > 1 ? "rule" : ""}
                ><span>${this.text(guess ? "card.prediction" : "card.total")}</span><b>${price(slot.total)}</b></span
            >
            ${predicted ? b2`<span class="rule"><span>${this.text("card.predicted")}</span><span>${price(predicted.total)}</span></span>
                          <span
                              ><span>${this.text("card.difference")}</span
                              ><span>${difference < 0 ? "\u2212" : "+"}${price(Math.abs(difference))}</span></span
                          >` : A}
        </div>`;
  }
  legend(shown2, predicted, miss) {
    const { prices, site } = shown2;
    const entries = [];
    if (this.config?.color_by === "thresholds") {
      const sorted = sortedThresholds(this.config.thresholds);
      if (sorted.length > 1) {
        const limit = (value) => Number.isInteger(value) ? this.number(value, 0) : this.price(shown2, value);
        sorted.forEach((threshold, index) => {
          const next = sorted[index + 1]?.value;
          const name = index === 0 ? `< ${limit(next)}` : next === void 0 ? `\u2265 ${limit(threshold.value)} ${site.price_unit}` : `${limit(threshold.value)}\u2013${limit(next)}`;
          entries.push({ color: thresholdColor(sorted, threshold.value), name });
        });
      }
      if (splitsBars(this.config) && prices.parts.length > 1) {
        const judged = this.judged(prices);
        const named = this.config.grey_others ? prices.parts.filter((part) => !judged.includes(part)) : prices.parts;
        named.forEach(
          (part, index) => entries.push({
            color: shade("var(--secondary-text-color)", this.config?.grey_others ? index + 1 : index),
            name: part.name
          })
        );
      }
    } else if (prices.parts.length > 1) {
      entries.push(...prices.parts);
    }
    if (!entries.length && !predicted) {
      return A;
    }
    const missed = miss === void 0 ? "" : ` \xB1${this.price(shown2, miss)}`;
    return b2`<div class="look-plate look-legend">
            ${entries.map((entry) => b2`<span><i class="dot" style="background: ${entry.color}"></i>${entry.name}</span>`)}
            ${predicted ? b2`<span><i class="dash"></i>${this.text("card.predicted_legend")}${missed}</span>` : A}
        </div>`;
  }
  /** Follows a mouse over the bars, and a finger from its touch on. */
  point(event, chart, slots, from, to) {
    const at = from + alongBars(event) * (to - from);
    const slot = slotAt(slots, at);
    if (slot?.start !== this.pointed?.start || chart !== this.pointed?.chart) {
      this.pointed = slot && { chart, start: slot.start };
    }
  }
  // ---- Texts ----
  price(shown2, value) {
    return shown2 && value !== void 0 ? this.number(value, shown2.digits) : DASH;
  }
  /** A length in minutes, in hours and what is over them. */
  lasting(minutes) {
    const part = (key, count) => count ? this.text(`card.${key}`).replace("{number}", String(count)) : "";
    return [part("hours", Math.floor(minutes / 60)), part("minutes", minutes % 60)].filter(Boolean).join(" ");
  }
  midnights(from, to) {
    const found = [];
    for (let at = shift("day", periodStart("day", from, this.zone()), 1, this.zone()); at < to; at = shift("day", at, 1, this.zone())) {
      found.push(at);
    }
    return found;
  }
  /** The hours under the bars, with the day's name at midnight. Over four days or more, the days' names in their middles. */
  axis(from, to) {
    const zone = this.zone();
    if (to - from >= 4 * DAY_MS2) {
      const bounds = [from, ...this.midnights(from, to), to];
      return bounds.slice(1).map((end, index) => ({ start: bounds[index], end })).filter(({ start, end }) => end - start > (to - from) / 16).map(({ start, end }) => ({ at: (start + end) / 2, label: this.format(start, { weekday: "short" }) }));
    }
    const step = [1, 2, 3, 6, 12].find((hours) => (to - from) / (hours * HOUR_MS3) <= 8) ?? 24;
    const ticks = [];
    const first = periodStart("hour", from, zone);
    for (let at = first < from ? first + HOUR_MS3 : first; at < to; at += HOUR_MS3) {
      const hour = hourOf(at, zone);
      if (hour % step === 0) {
        ticks.push({ at, label: this.format(at, hour === 0 ? { weekday: "short" } : { hour: "numeric" }) });
      }
    }
    return ticks;
  }
  times(slot) {
    return `${this.time(slot.start)}\u2013${this.time(slot.end)}`;
  }
  /** A slot's times with its day, unless it is today. `dated` has the date too, and a slot of a day is its day alone. */
  slotLabel(slot, dated = false) {
    if (slot.end - slot.start >= DAY_MS2 - HOUR_MS3) {
      return this.day(slot.start);
    }
    const day = dated ? this.day(slot.start) : this.today(slot.start) ? "" : this.format(slot.start, { weekday: "short" });
    return `${day} ${this.times(slot)}`.trim();
  }
  /** When a slot starts, with its day unless it is today. */
  slotStart(slot) {
    const time = this.time(slot.start);
    return this.today(slot.start) ? time : `${this.format(slot.start, { weekday: "short" })} ${time}`;
  }
  today(at) {
    return periodStart("day", at, this.zone()) === periodStart("day", this.now, this.zone());
  }
  day(at) {
    return this.format(at, { weekday: "short", day: "numeric", month: "numeric" });
  }
  time(at) {
    return clock(at, this.language(), this.zone());
  }
  static get styles() {
    return [
      cardStyles,
      i`
                .length {
                    display: flex;
                    align-items: center;
                    justify-content: space-between;
                    gap: 8px;
                    height: 28px;
                    font-size: 13px;
                    white-space: nowrap;
                    color: var(--secondary-text-color);
                }
                .length > span {
                    min-width: 0;
                    overflow: hidden;
                    text-overflow: ellipsis;
                }
                .stepper {
                    flex: none;
                    display: flex;
                    align-items: center;
                    box-sizing: border-box;
                    height: 28px;
                    border: 1px solid var(--divider-color);
                    border-radius: 14px;
                    overflow: hidden;
                    --mdc-icon-size: 16px;
                }
                .stepper b {
                    min-width: 72px;
                    text-align: center;
                }
                .stepper button {
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    width: 32px;
                    height: 26px;
                }
                .stepper button ha-icon {
                    display: flex;
                }
                .stepper button:disabled {
                    opacity: 0.3;
                }
                .stepper button:focus-visible {
                    outline: 2px solid var(--primary-color);
                    outline-offset: -2px;
                    border-radius: 14px;
                }
                .tiles {
                    display: grid;
                    grid-template-columns: repeat(2, minmax(0, 1fr));
                    gap: ${TILE_GAP}px;
                }
                .tiles.of-1 {
                    grid-template-columns: minmax(0, 1fr);
                }
                /* In one row, as a chart takes the height this leaves. Without charts they stay in two. */
                ha-card:not(.narrow) .tiles.of-3:not(.alone) {
                    grid-template-columns: repeat(3, minmax(0, 1fr));
                }
                .narrow .tiles.of-3 > :last-child,
                .tiles.of-3.alone > :last-child {
                    grid-column: 1 / -1;
                }
                .tile {
                    box-sizing: border-box;
                    min-width: 0;
                    height: ${TILE}px;
                    padding: 8px 10px;
                    border-radius: 12px;
                    background: var(--utility-ground);
                    text-align: start;
                    white-space: nowrap;
                }
                .tile > span {
                    display: block;
                    overflow: hidden;
                    text-overflow: ellipsis;
                }
                .tile-name,
                .tile-when {
                    font-size: 12px;
                    line-height: 16px;
                    color: var(--secondary-text-color);
                }
                /* The unit wraps out of view when it doesn't fit beside its number. */
                .tile > .tile-value {
                    display: flex;
                    flex-wrap: wrap;
                    align-items: baseline;
                    column-gap: 4px;
                    height: 30px;
                    font-size: 24px;
                    line-height: 30px;
                    font-variant-numeric: tabular-nums;
                }
                .tile-value small {
                    font-size: 12px;
                    color: var(--secondary-text-color);
                }
                button.tile:focus-visible {
                    outline: 2px solid var(--primary-color);
                    outline-offset: 1px;
                }
                .tile.on {
                    box-shadow: inset 0 0 0 1px var(--primary-color);
                }
                @media (hover: hover) {
                    button.tile:hover {
                        background: var(--utility-lit);
                    }
                    .stepper:hover {
                        border-color: var(--secondary-text-color);
                    }
                }
                .chart {
                    flex: 1 1 auto;
                    min-height: ${chartHeight(CHART_ROWS[0])}px;
                }
                .chart.ahead {
                    min-height: ${chartHeight(PREDICTION_ROWS[0])}px;
                }
                .chart-heading {
                    flex: none;
                    display: flex;
                    justify-content: space-between;
                    gap: 8px;
                    height: ${CHART_HEADING}px;
                    font-size: 12px;
                    line-height: 14px;
                    white-space: nowrap;
                    color: var(--secondary-text-color);
                }
                .plot {
                    cursor: crosshair;
                    touch-action: pan-y;
                }
                .plot svg {
                    position: absolute;
                    inset: 0 ${PLOT_SIDE}px;
                    width: calc(100% - ${2 * PLOT_SIDE}px);
                    overflow: visible;
                    height: 100%;
                    display: block;
                }
                .plot line,
                .plot path {
                    vector-effect: non-scaling-stroke;
                }
                .grid {
                    stroke: var(--plot-grid);
                    stroke-width: 1;
                }
                .grid.zero {
                    stroke: var(--secondary-text-color);
                }
                .net {
                    stroke: var(--primary-text-color);
                    stroke-width: 1.5;
                }
                /* Without gaps, or the bars' smoothed edges would show as stripes. */
                .dense {
                    shape-rendering: crispEdges;
                }
                .midnight {
                    stroke: color-mix(in srgb, var(--secondary-text-color) 22%, transparent);
                    stroke-width: 1;
                    stroke-dasharray: 2 3;
                }
                .past {
                    opacity: 0.42;
                }
                .dim {
                    opacity: 0.3;
                }
                .guess {
                    opacity: 0.75;
                }
                .mixed .guess {
                    opacity: 0.6;
                }
                /* The known prices at the prediction's start, on a ground of their own up to a line. */
                .settled {
                    fill: var(--plot-grid);
                }
                .boundary {
                    stroke: var(--secondary-text-color);
                    stroke-width: 1.5;
                }
                .pointed,
                .lit {
                    fill: var(--primary-text-color);
                    opacity: 0.16;
                }
                .level {
                    stroke: var(--primary-color);
                    stroke-width: 2;
                }
                .predicted,
                .predicted-edge {
                    fill: none;
                    stroke: var(--utility-price-predicted-color, var(--primary-text-color));
                    stroke-width: 1.4;
                    stroke-dasharray: 4 2;
                }
                /* A ground of the card's own colour under the line, which shows it on a bar of any colour. */
                .predicted-edge {
                    stroke: var(--card-background-color, #fff);
                    stroke-width: 3;
                    stroke-dasharray: none;
                    opacity: 0.6;
                }
                .now-line {
                    stroke: var(--primary-text-color);
                    stroke-width: 1.5;
                }
                .frame > .tip {
                    top: 4px;
                }
                .dash {
                    width: 14px;
                    margin-inline-end: 5px;
                    border-top: 1.5px dashed var(--utility-price-predicted-color, var(--primary-text-color));
                }
            `
    ];
  }
};
__decorateClass([
  r5()
], UtilityPriceCard.prototype, "rows", 2);
__decorateClass([
  r5()
], UtilityPriceCard.prototype, "now", 2);
__decorateClass([
  r5()
], UtilityPriceCard.prototype, "pointed", 2);
__decorateClass([
  r5()
], UtilityPriceCard.prototype, "picked", 2);
__decorateClass([
  r5()
], UtilityPriceCard.prototype, "length", 2);
__decorateClass([
  r5()
], UtilityPriceCard.prototype, "hovered", 2);
__decorateClass([
  r5()
], UtilityPriceCard.prototype, "pinned", 2);
if (!customElements.get("utility-price-card")) {
  const registry = window;
  registry.customCards = registry.customCards ?? [];
  registry.customCards.push({
    type: "utility-price-card",
    name: translate(browserLanguage(), "common.price_name"),
    description: translate(browserLanguage(), "common.price_description"),
    documentationURL: "https://github.com/jesmak/utility_cost_tracker#utility-price-card",
    preview: true
  });
  customElements.define("utility-price-card", UtilityPriceCard);
}

// src/utility-cost-card.ts
var HOUR_MS4 = 36e5;
var DENSE_FROM2 = 40;
var BAR_HOURS = { hour: 1, day: 24, month: 730 };
var DASH2 = "\u2013";
var total = (segments2) => segments2.reduce((sum2, segment) => sum2 + segment.value, 0);
var UtilityCostCard = class extends SiteCard {
  constructor() {
    super();
    /** The site's known prices, which tell whether an hour has parts and divide one into them. */
    this.known = [];
    this.pricesAsked = 0;
    this.offset = 0;
    this.listed = 0;
    /** Whether the latest press was a finger's, as not every browser tells it of a click. */
    this.touching = false;
    this.statistics = new StatisticsCache();
    new ScrollFade(this, () => this.renderRoot.querySelectorAll(".look-scroll"));
  }
  static getConfigElement() {
    return document.createElement("utility-cost-card-editor");
  }
  static getStubConfig(hass) {
    return firstSite(hass);
  }
  setConfig(config) {
    if (!config) {
      this.fail("invalid_configuration");
    }
    const list = this.hasList(config);
    this.checkShared(config, COST_LAYOUTS, [], rowsFor(costHeight(config, false, list, "least") + (list ? LIST_LEAST : 0)));
    if (config.period != null && !PERIODS.includes(config.period)) {
      this.fail("invalid_period");
    }
    if (config.tax != null && !TAX_MODES.includes(config.tax)) {
      this.fail("invalid_tax");
    }
    if (config.lines != null && !LINES.includes(config.lines)) {
      this.fail("invalid_lines");
    }
    if (SOFT_MAXES.some((key) => config[key] != null && !(Number.isFinite(config[key]) && config[key] > 0))) {
      this.fail("invalid_soft_max");
    }
    if (config.site !== this.config?.site) {
      this.site = void 0;
      this.view = void 0;
      this.failed = void 0;
      this.picked = void 0;
      this.offset = 0;
      this.known = [];
      this.pricesAsked = 0;
      this.statistics.clear();
    }
    this.config = config.title == null ? config : { ...config, title: String(config.title) };
  }
  connectedCallback() {
    super.connectedCallback();
    this.timer = window.setInterval(() => void this.read(), REFRESH_MS);
  }
  disconnectedCallback() {
    super.disconnectedCallback();
    window.clearInterval(this.timer);
    this.hovered = void 0;
  }
  willUpdate(changed) {
    if (changed.has("config") || changed.has("picked") || changed.has("offset") || changed.has("hass") && !changed.get("hass")) {
      void this.read();
    }
  }
  adopt(other) {
    this.site = other.site;
    this.view = other.view;
    this.known = other.known;
    this.pricesAsked = other.pricesAsked;
  }
  touchedElsewhere() {
    this.hovered = void 0;
  }
  // ---- Height ----
  /** Whether the card ends in a part as long as the site makes it: the bill, or the legend without a chart to be in. */
  hasList(config = this.config) {
    const legend = shows(config, "show_legend") && shows(config, "show_share") && !shows(config, "show_chart");
    return shows(config, "show_bill") || legend;
  }
  /** Whether the bill has two sides, costs and income, which give the head a line and the share bar a second bar. */
  twoSided() {
    const hidden = this.config?.hidden_elements ?? [];
    const left = this.site?.elements.filter((element) => !hidden.includes(element.id)) ?? [];
    return left.some((element) => element.income) && left.some((element) => !element.income);
  }
  /** The card's height on whole rows, and the list's when it is longer than its most and scrolls. */
  heights() {
    const config = this.config ?? {};
    const list = this.hasList();
    const heights = filledHeights(costHeight(config, this.twoSided(), list), list ? this.listed : 0, listHeight(config));
    return heights.list !== void 0 && heights.list >= this.listed ? { card: heights.card } : heights;
  }
  ownHeight() {
    return this.heights().card;
  }
  leastHeight() {
    const list = this.hasList();
    return costHeight(this.config ?? {}, this.twoSided(), list, "least") + (list ? LIST_LEAST : 0);
  }
  /** The bars and the bill's amounts need about a phone's width. The compact head alone fits in half of it. */
  leastColumns() {
    return this.config?.layout === "compact" && !shows(this.config, "show_chart") ? 6 : 12;
  }
  listStyle() {
    const height = this.held() ? void 0 : this.heights().list;
    return height === void 0 ? A : `height: ${height}px`;
  }
  /** The height the list has before it scrolls. */
  listRoom() {
    if (!this.held()) {
      return this.heights().list ?? Infinity;
    }
    const card = this.renderRoot.querySelector("ha-card")?.offsetHeight ?? 0;
    return Math.max(card - costHeight(this.config ?? {}, this.twoSided(), true), LIST_LEAST);
  }
  measure() {
    super.measure();
    const lines = this.renderRoot.querySelector(".list > .lines");
    lines?.style.removeProperty("--tight");
    this.listed = lines?.offsetHeight ?? 0;
    lines?.parentElement?.style.setProperty("--listed", `${this.listed}px`);
    const count = lines?.querySelectorAll(".element, .item, .sum").length;
    if (lines && count) {
      const tight = tightened(this.listed, this.listRoom(), count);
      if (tight) {
        lines.style.setProperty("--tight", `${tight}px`);
      }
    }
    const list = this.hasList();
    const rest = costHeight(this.config ?? {}, this.twoSided(), list);
    this.spread(rest + (list ? this.listed : 0), lines, count);
  }
  // ---- Data ----
  /** Reads the site, and the period shown with what the options need of its history. */
  async read() {
    const hass = this.hass;
    const entry = this.config?.site;
    if (!hass?.callWS || !entry || !this.isConnected) {
      return;
    }
    const read2 = ++this.reads;
    try {
      const site = await hass.callWS({ type: `${DOMAIN}/site`, entry_id: entry });
      if (site.periods.hour && Date.now() - this.pricesAsked >= PRICES_MS) {
        this.known = await this.prices(hass, entry);
      }
      const period = this.periodOf(site);
      const wants = {
        chart: shows(this.config, "show_chart"),
        previous: shows(this.config, "show_estimate"),
        line: shows(this.config, "show_usage")
      };
      const view = period ? await loadView(hass, this.statistics, site, entry, period, this.offset, Date.now(), wants, this.known) : void 0;
      if (read2 !== this.reads) {
        return;
      }
      this.site = site;
      this.view = view;
      this.failed = view ? void 0 : "unavailable";
    } catch (error) {
      if (read2 !== this.reads) {
        return;
      }
      const missing = error?.code === "not_found";
      if (missing || !this.site) {
        this.failed = missing ? "not_found" : "unavailable";
      }
    }
  }
  /** The known prices. Without them the card has no hours, and the rest of it works. */
  async prices(hass, entry) {
    try {
      const rows = await hass.callWS({ type: `${DOMAIN}/prices`, entry_id: entry });
      this.pricesAsked = Date.now();
      return rows.known ?? [];
    } catch {
      return this.known;
    }
  }
  /** The periods the card offers, shortest first: those the site follows, an hour only when its prices change within it. */
  followed(site) {
    return PERIODS.filter((period) => site.periods[period] && (period !== "hour" || changesWithinHour(this.known)));
  }
  /** The period picked in the card, else the configured one, else the month, else the site's longest. */
  periodOf(site) {
    const followed = this.followed(site);
    return [this.picked, this.config?.period, "month"].find((period) => period && followed.includes(period)) ?? followed.at(-1);
  }
  options() {
    return {
      tax: this.config?.tax ?? "included",
      positive: this.config?.positive ?? (this.site ? defaultPositive(this.site) : "costs"),
      hidden: this.config?.hidden_elements ?? [],
      picked: this.config?.picked_items ?? [],
      colors: this.config?.colors ?? {},
      removed: this.text("card.removed")
    };
  }
  pick(period) {
    this.picked = period;
    this.offset = 0;
    this.hovered = void 0;
  }
  step(by) {
    this.offset += by;
    this.hovered = void 0;
  }
  // ---- The layouts ----
  render() {
    if (!this.hass || !this.config) {
      return A;
    }
    const site = this.site;
    const view = site && this.view;
    const bill = view && shown(site, view.ledger, view.period, this.options());
    const layout = this.config.layout ?? "full";
    return this.card(
      layout === "line" ? this.row(site, view, bill) : layout === "compact" ? this.compact(site, view, bill) : this.full(site, view, bill),
      this.trouble("unavailable")
    );
  }
  full(site, view, bill) {
    const config = this.config;
    const price = site ? this.priceNow(site) : null;
    const said = price == null || !site ? DASH2 : this.price(site, price);
    const [before, after] = this.text(site && sells(site) ? "card.sale" : "card.now").split("{price}");
    const followed = site ? this.followed(site) : [];
    return b2`${this.head(
      shows(config, "show_price") ? b2`<span class="now"
                      >${before}${this.tappable(site && !sells(site) ? this.sensor("site_price") : void 0, b2`<b>${said}</b>`)}${after}</span
                  >` : A
    )}
        ${shows(config, "show_periods") ? segments(
      followed.map((value) => ({ value, name: this.text(`periods.${value}`), icon: PERIOD_ICONS[value] })),
      site && this.periodOf(site),
      (period) => this.pick(period)
    ) : A}
        ${this.amounts(site, view, bill)} ${shows(config, "show_estimate") ? this.estimate(site, view, bill) : A}
        ${this.below(site, view, bill)}`;
  }
  /** The share bar, the chart and the list, which the whole card and the compact one both end in. */
  below(site, view, bill) {
    const config = this.config;
    const charted = shows(config, "show_chart");
    const entries = !shows(config, "show_bill") && shows(config, "show_legend") && site && bill ? this.legend(site, bill) : A;
    return b2`${shows(config, "show_share") ? this.share(bill) : A} ${charted ? this.chart(site, view, entries) : A}
        ${shows(config, "show_bill") ? site && bill ? this.bill(site, bill) : A : entries !== A && !charted ? b2`<div class="look-scroll list" style=${this.listStyle()}><div class="lines legend">${entries}</div></div>` : A}`;
  }
  /** The period between the arrows to the ones before and after it, its total and what was consumed. */
  amounts(site, view, bill) {
    const config = this.config;
    const [label, detail] = view ? this.label(view) : [DASH2, ""];
    const arrow = (by, icon, key, possible) => shows(config, "show_earlier") ? b2`<button
                      type="button"
                      class="arrow"
                      ?disabled=${!possible}
                      title=${this.text(key)}
                      aria-label=${this.text(key)}
                      @click=${() => this.step(by)}
                  >
                      <ha-icon .icon=${icon}></ha-icon>
                  </button>` : A;
    const fees = bill ? this.fees(bill) : void 0;
    return b2`<div class="amounts">
            ${arrow(-1, "mdi:chevron-left", "card.earlier", view?.earlier)}
            <div class="amount">
                <div class="period">${label}${detail ? b2`<span>${detail}</span>` : A}</div>
                <div>
                    ${this.tappable(view && this.sensor(`site_total_${view.period}`), bill ? this.money(bill.total) : DASH2, "big total", fees)}
                </div>
                ${shows(config, "show_consumption") ? b2`<div class="facts">
                              ${site && view && bill ? this.consumption(site, view, bill) : DASH2}${fees ? b2`<span class="fees"> · ${fees}</span>` : A}
                          </div>` : A}
                ${this.twoSided() ? b2`<div class="facts sides">${bill ? this.sides(bill) : A}</div>` : A}
            </div>
            ${arrow(1, "mdi:chevron-right", "card.later", view && !view.current)}
        </div>`;
  }
  used(site, view) {
    return this.quantity(site, view.ledger.consumption);
  }
  quantity(site, used) {
    return `${this.number(used, used < 10 ? 2 : 1)}${site.unit ? ` ${site.unit}` : ""}`;
  }
  consumption(site, view, bill) {
    const paid = averagePrice(site, bill, view.ledger.consumption);
    return b2`${sells(site) ? `${this.text("card.sold")} ` : A}${this.tappable(site.meter?.entity, b2`<b>${this.used(site, view)}</b>`)}${paid === void 0 ? A : b2` · ${this.text("card.average_short").replace("{price}", "")}<b>${this.price(site, paid)}</b>`}`;
  }
  /** The two sides of a bill that has both, the side that counts up first, positive and with tax unless it is left out. */
  sides(bill) {
    const [up, down] = this.options().positive === "costs" ? ["card.costs", "card.income"] : ["card.income", "card.costs"];
    return [
      this.text(up).replace("{amount}", this.money(total(bill.segments))),
      this.text(down).replace("{amount}", this.money(total(bill.against)))
    ].join(" \xB7 ");
  }
  compact(site, view, bill) {
    const config = this.config;
    const guess = site && view && bill && shows(config, "show_estimate") ? this.estimated(site, view, bill) : void 0;
    const [before, after] = this.text("card.estimate_short").split("{amount}");
    return b2`${this.head(
      this.tappable(
        view && this.sensor(`site_total_${view.period}`),
        bill ? this.money(bill.total) : DASH2,
        "big total",
        bill ? this.fees(bill) : void 0
      )
    )}
            <div class="look-sub">
                ${view ? this.label(view)[0] : DASH2}${site && view && shows(config, "show_consumption") ? b2` · ${this.tappable(site.meter?.entity, b2`<b>${this.used(site, view)}</b>`)}` : A}${guess ? b2` · ${before}<b>${this.money(guess.total)}</b>${after}` : A}
            </div>
            ${this.below(site, view, bill)}`;
  }
  row(site, view, bill) {
    const config = this.config;
    if (!site || !view || !bill) {
      return this.line(DASH2, []);
    }
    const guess = shows(config, "show_estimate") ? this.estimated(site, view, bill) : void 0;
    return this.line(this.money(bill.total), [
      { long: this.label(view, true)[0] },
      ...shows(config, "show_consumption") ? [{ long: this.used(site, view), short: this.used(site, view), icon: "mdi:gauge", minor: true }] : [],
      ...guess ? [
        {
          long: this.text("card.estimate_short").replace("{amount}", this.money(guess.total)),
          short: this.money(guess.total),
          icon: "mdi:finance"
        }
      ] : []
    ]);
  }
  // ---- The parts ----
  /**
   * The price per unit now, in the price unit: what the site's own meter costs, or on a site that sells, what its income
   * elements pay. None while a price isn't known.
   */
  priceNow(site) {
    if (!sells(site)) {
      return site.prices.total;
    }
    const prices = site.elements.filter((element) => element.income).map((element) => site.prices[element.id]);
    return prices.length && prices.every((price) => price != null) ? prices.reduce((sum2, price) => sum2 + price, 0) : null;
  }
  /** When the period under way gets its estimate, as the card says it, while the site's history is too short for one. */
  estimateFrom(view) {
    if (view.estimateFrom === void 0) {
      return void 0;
    }
    const day = periodStart("day", view.estimateFrom, this.zone());
    const at = day < view.estimateFrom ? shift("day", day, 1, this.zone()) : day;
    const thisYear = this.format(at, { year: "numeric" }) === this.format(Date.now(), { year: "numeric" });
    const options = { day: "numeric", month: "numeric", ...thisYear ? {} : { year: "numeric" } };
    return this.text("card.estimate_from").replace("{date}", this.format(at, options));
  }
  /**
   * What the period's total holds in fixed fees, as the card says it, or undefined when it holds none. The chart's bars
   * leave out a fee whose period is longer than a bar's, so this tells the total and the bars apart.
   */
  fees(bill) {
    const fees = bill.elements.flatMap((element) => element.items).filter((item) => item.item.kind === "fixed_fee").reduce((sum2, item) => sum2 + item.value, 0);
    return Math.abs(fees) > 5e-3 ? this.text("card.includes_fees").replace("{amount}", this.money(fees)) : void 0;
  }
  /** The whole period's estimate, when this is the current period and the history has what its rest is counted from. */
  estimated(site, view, bill) {
    if (!view.rest) {
      return void 0;
    }
    const rest = shown(site, view.rest, view.period, this.options()).total;
    return { rest, total: bill.total + rest };
  }
  /**
   * The period under way: its estimate with how much of it has been spent against how much of the period has passed, and
   * the period before, at the same point and whole. An earlier one is compared with the period before it. What there is
   * none of is a dash, so the box is always as high.
   */
  estimate(site, view, bill) {
    return b2`<div class="estimate">
            ${site && view && bill && !view.current ? this.comparison(site, view, bill) : this.prospect(site, view, bill)}
        </div>`;
  }
  /** A line of the box, with how the period shown differs from its figure. */
  compared(label, value, change, title) {
    return b2`<div class="row" title=${title ?? label}>
            <span class="row-label">${label}</span
            ><span class="row-value">${value ?? DASH2}${value !== void 0 && change ? b2` ${change}` : A}</span>
        </div>`;
  }
  /** A bar filled up to one share of its width, with a mark at another. */
  progress(filled, mark, title) {
    return b2`<div class="progress" title=${title ?? A}>
            <div><i style="width: ${filled * 100}%"></i></div>
            ${mark === void 0 ? A : b2`<u style="left: ${mark * 100}%"></u>`}
        </div>`;
  }
  prospect(site, view, bill) {
    const period = view?.period ?? this.config?.period ?? "month";
    const of = (ledger) => site && view && ledger ? shown(site, ledger, view.period, this.options()).total : void 0;
    const guess = site && view && bill ? this.estimated(site, view, bill) : void 0;
    const previous = of(view?.previous);
    const same = of(view?.previousSame);
    const money = (value) => value === void 0 ? void 0 : this.money(value);
    const spent = guess && bill && guess.total > 0 ? Math.min(Math.max(bill.total / guess.total, 0), 1) : 0;
    const basis = guess && view ? `${view.rated ? this.text("card.rest_rate").replace("{days}", String(RATE_DAYS)) : this.text("card.rest")}, ${this.money(guess.rest)}` : void 0;
    const told = guess && this.text("card.progress").replace("{spent}", this.number(spent * 100, 0)).replace("{elapsed}", this.number(view.elapsed * 100, 0));
    return b2`${this.compared((view && this.estimateFrom(view)) ?? this.text(`estimate.${period}`), money(guess?.total), void 0, basis)}
        ${this.progress(spent, guess && view.elapsed, told)}
        ${this.compared(this.text(`same.${period}`), money(same), same === void 0 || !bill ? void 0 : this.change(bill.total, same))}
        ${this.compared(this.text(`whole.${period}`), money(previous))}`;
  }
  /** An earlier period against the one before it: the cost, with both on one bar, the consumption and the average price. */
  comparison(site, view, bill) {
    const before = view.previous && shown(site, view.previous, view.period, this.options());
    const used = view.previous?.consumption;
    const paid = before && used !== void 0 ? averagePrice(site, before, used) : void 0;
    const now = averagePrice(site, bill, view.ledger.consumption);
    const most = Math.max(bill.total, before?.total ?? 0);
    const share = (value) => most > 0 ? Math.max(value / most, 0) : 0;
    const label = this.text(`previous.${view.period}`);
    return b2`${this.compared(label, before && this.money(before.total), before && this.change(bill.total, before.total))}
        ${this.progress(before ? share(bill.total) : 0, before && share(before.total), before && `${label} ${this.money(before.total)}`)}
        ${this.compared(
      this.text(sells(site) ? "card.previous_sold" : "card.previous_used"),
      used === void 0 ? void 0 : this.quantity(site, used),
      used === void 0 ? void 0 : this.change(view.ledger.consumption, used)
    )}
        ${this.compared(
      this.text("card.previous_price"),
      paid === void 0 ? void 0 : this.price(site, paid),
      paid === void 0 || now === void 0 ? void 0 : this.change(now, paid)
    )}`;
  }
  /**
   * How much more or less `value` is than `against`, in percent of the amount `against` is, as either can be under zero
   * when income counts. More is worse when costs count up, and better when income does. Nothing has no percentage.
   */
  change(value, against) {
    const percent = (value - against) / Math.abs(against) * 100;
    if (against === 0 && value !== 0) {
      return b2`<span class="change">${DASH2}</span>`;
    }
    if (!Number.isFinite(percent) || Math.abs(percent) < 0.5) {
      return b2`<span class="change">${this.text("card.no_change")}</span>`;
    }
    const worse = percent > 0 === (this.options().positive === "costs");
    return b2`<span class="change ${worse ? "worse" : "better"}"
            >${percent > 0 ? "\u25B2" : "\u25BC"} ${this.number(Math.abs(percent), 0)} %</span
        >`;
  }
  stripes(segments2, whole, along) {
    return segments2.filter((segment) => segment.value > 0).map((segment) => b2`<i style="${along}: ${segment.value / whole * 100}%; background: ${segment.color}"></i>`);
  }
  share(bill) {
    const segments2 = (bill?.segments ?? []).filter((segment) => segment.value > 0);
    const against = (bill?.against ?? []).filter((segment) => segment.value > 0);
    const whole = Math.max(total(segments2), total(against)) || 1;
    const shares = total(segments2) || 1;
    const side = (event) => {
      if (event.pointerType === "touch") {
        return;
      }
      const bar = event.currentTarget.getBoundingClientRect();
      this.sharing = event.clientX - bar.left < bar.width / 2 ? "left" : "right";
    };
    return b2`<div class="share" @pointermove=${side} @pointerleave=${() => this.sharing = void 0}>
            <div class="share-bar" role="img" aria-label=${this.text("card.share")}>${this.stripes(segments2, whole, "width")}</div>
            ${this.twoSided() ? b2`<div class="share-bar against" aria-hidden="true">${this.stripes(against, whole, "width")}</div>` : A}
            ${this.sharing && bill ? b2`<div class="look-tip tip" style="${this.sharing}: 0" aria-hidden="true">
                          ${segments2.map(
      (segment) => this.entry(segment, `${this.money(segment.value)} \xB7 ${this.number(segment.value / shares * 100, 0)} %`)
    )}
                          ${against.map((segment) => this.entry(segment, this.money(-segment.value)))}
                          <span class="rule"><span>${this.text("card.total")}</span><b>${this.money(bill.total)}</b></span>
                      </div>` : A}
        </div>`;
  }
  /** A line of a popup, with the colour it tells of. */
  entry(segment, value) {
    return b2`<span
            ><span><i class="dot" style="background: ${segment.color}"></i>${segment.name}</span><span>${value}</span></span
        >`;
  }
  /** The chart's frame with nothing in it, while the site is read or for a period there is no finer history of. */
  empty(text) {
    return b2`<div class="chart" style="flex-basis: ${this.chartBasis()}px">
            <div class="frame">
                <div class="look-plot bars">
                    ${text ? nothingToShow("mdi:chart-line", text, { middle: true, beside: this.low }) : A}
                </div>
            </div>
            <div class="axis"></div>
        </div>`;
  }
  chartBasis() {
    const config = this.config;
    return chartHeight(config.chart_rows ?? defaultCostRows(config));
  }
  /** The bars and the line, with the legend's entries over them. */
  chart(site, view, entries) {
    if (!site || !view) {
      return this.empty();
    }
    if (!view.columns) {
      return this.empty(this.text("card.no_parts"));
    }
    const part = PARTS[view.period];
    const options = this.options();
    const columns = view.columns.map((column) => ({ column, bill: shown(site, column.ledger, part ?? "hour", options) }));
    const leftOut = (column) => Boolean(column.partial && !column.current && !shows(this.config, "show_partial"));
    const drawn = columns.filter(({ column }) => !leftOut(column));
    const top = Math.max(...drawn.map((column) => total(column.bill.segments)), 0);
    const bottom = Math.max(...drawn.map((column) => total(column.bill.against)), 0);
    const tallest = Math.max(top, bottom);
    const digits = tallest > 0 && tallest < 0.05 ? 3 : 2;
    const from = view.columns.find(leftOut)?.end ?? 0;
    const rates = (view.line ?? []).filter((point) => point.end > point.start && point.start >= from).map((point) => ({ at: (point.start + point.end) / 2, rate: point.amount * HOUR_MS4 / (point.end - point.start) }));
    const most = Math.max(...rates.map((point) => point.rate), 0);
    const opens = part !== void 0 && this.followed(site).includes(part) && shows(this.config, "show_periods");
    const hovered = this.hovered && columns[this.hovered.index];
    const hours = part ? BAR_HOURS[part] : (columns[0].column.end - columns[0].column.start) / HOUR_MS4;
    const costFloor = (this.config?.cost_soft_max ?? 0) * hours;
    const rateFloor = this.config?.consumption_soft_max ?? 0;
    const cost = twoSided(Math.max(top, costFloor), bottom);
    const above = cost.steps - cost.below;
    const rate = { step: niceUp(Math.max(most, rateFloor) / Math.max(above, 1)) };
    const reach = Math.max(cost.step ? top / cost.step : 0, rate.step ? most / rate.step : 0);
    const headroom = entries === A ? 0 : this.headroom;
    const steps = Math.max(cost.steps, (reach + cost.below) / (1 - Math.min(headroom, LEGEND_SHARE)));
    const highest = Math.floor(steps + 1e-9) - cost.below;
    const ticks = Array.from({ length: highest + cost.below }, (_2, index) => highest - index);
    const at = (tick) => (tick + cost.below) / steps * 100;
    const costTop = cost.step * steps || 1;
    const rateTop = rate.step * (steps - cost.below) || 1;
    const zero = at(0);
    const currency = numberFormat(this.language(), { style: "currency", currency: site.currency }).formatToParts(0).find((piece) => piece.type === "currency")?.value ?? site.currency;
    const numbers2 = (step, unit, kind) => step ? [...ticks, ...kind === "cost" && cost.below ? [-cost.below] : []].filter((tick) => kind === "cost" ? tick !== 0 : tick > 0).filter((tick) => 100 - at(tick) >= headroom * 100 || kind === "cost" && !this.covered).map((tick, index) => ({ tick, text: `${this.number(tick * step, decimals(step))}${index ? "" : ` ${unit}`}` })) : [];
    const costNumbers = numbers2(cost.step, currency, "cost");
    const rateNumbers = most > 0 ? numbers2(rate.step, this.rateUnit(site), "rate") : [];
    const costRoom = cost.step ? ticks.filter((tick) => tick > 0).map((tick) => this.number(tick * cost.step, decimals(cost.step))) : [];
    const side = (shown2, kind) => b2`<div class="numbers ${kind}" aria-hidden="true">
                ${kind === "cost" ? b2`<i data-room=${numbersRoom(costRoom, currency)}></i>` : A}
                ${shown2.map(({ tick, text }) => b2`<span class="look-plate" style="top: ${`min(${100 - at(tick)}%, 100% - ${NUMBER_HEIGHT + 2 * NUMBER_GAP}px)`}">${text}</span>`)}
            </div>`;
    const dense = columns.length > DENSE_FROM2;
    const gap = dense ? 1 : 2;
    return b2`<div class="chart" style="flex-basis: ${this.chartBasis()}px">
            <div class="frame">
                <div
                    class="look-plot bars ${dense ? "dense" : ""}"
                    role="group"
                    aria-label=${this.text("card.chart")}
                    @pointerdown=${(event) => this.touching = event.pointerType === "touch"}
                    @pointermove=${(event) => this.hover(event, columns.length)}
                    @pointerleave=${(event) => {
      if (event.pointerType !== "touch") {
        this.hovered = void 0;
      }
    }}
                >
                    ${ticks.filter((tick) => at(tick) > 0.01 && at(tick) < 99.99).map((tick) => b2`<i class="grid ${tick === 0 ? "zero" : ""}" style="bottom: ${at(tick)}%"></i>`)}
                    ${columns.map(({ column, bill: columnBill }, index) => {
      const label = `${this.columnLabel(part, column)} ${this.money(columnBill.total, digits)}`;
      const state = `${column.current ? "current" : ""} ${this.hovered?.index === index ? "lit" : ""}`;
      const bars = column.future || leftOut(column) ? A : cost.below ? this.stacks(columnBill, costTop, zero) : this.stripes(columnBill.segments, costTop, "height");
      return opens && !column.future ? b2`<button
                                  type="button"
                                  class="column ${state}"
                                  aria-label=${label}
                                  @click=${() => this.press(index, () => this.open(part, column.start))}
                              >
                                  ${bars}
                              </button>` : b2`<div class="column ${state}" role="img" aria-label=${label} @click=${() => this.press(index)}>
                                  ${bars}
                              </div>`;
    })}
                    ${most > 0 ? b2`<svg
                                  class="usage-line"
                                  viewBox="0 0 ${columns.length} 100"
                                  preserveAspectRatio="none"
                                  aria-hidden="true"
                              >
                                  <polyline
                                      points=${rates.map(
      (point) => `${this.across(view.columns, point.at).toFixed(3)},${(100 - zero - point.rate / rateTop * (100 - zero)).toFixed(2)}`
    ).join(" ")}
                                  />
                              </svg>` : A}
                    ${side(costNumbers, "cost")}${side(rateNumbers, "rate")}
                    ${entries === A ? A : b2`<div class="look-plate look-legend">${entries}</div>`}
                </div>
                ${hovered ? this.tip(site, part, hovered.column, hovered.bill, digits, this.hovered.index / columns.length, opens) : A}
            </div>
            <div class="axis">
                ${this.axis(view).map((entry) => {
      const middle = `(100% + ${gap}px) * ${((entry.place + 0.5) / columns.length).toFixed(4)} - ${gap / 2}px`;
      const half = `${(entry.label.length * 0.55).toFixed(2)}ch`;
      return b2`<span style="left: ${`clamp(${half}, ${middle}, 100% - ${half})`}">${entry.label}</span>`;
    })}
            </div>
        </div>`;
  }
  /** A bar with both sides: the side that counts up over zero, the other under it, and a mark at what they come to. */
  stacks(bill, span, zero) {
    const sum2 = (segments2) => segments2.reduce((total2, segment) => total2 + segment.value, 0);
    const up = sum2(bill.segments);
    const down = sum2(bill.against);
    return b2`<span class="stack up" style="bottom: ${zero}%; height: ${up / span * 100}%"
                >${this.stripes(bill.segments, up || 1, "height")}</span
            ><span class="stack down" style="top: ${100 - zero}%; height: ${down / span * 100}%"
                >${this.stripes(bill.against, down || 1, "height")}</span
            >${up > 0 && down > 0 ? b2`<i class="net" style="bottom: ${zero + (up - down) / span * 100}%"></i>` : A}`;
  }
  /** What the bar pointed at holds: its cost by element, its consumption and what that cost on average. */
  tip(site, part, column, bill, digits, across, opens) {
    const segments2 = [
      ...bill.segments.filter((segment) => segment.value > 0),
      ...bill.against.filter((segment) => segment.value > 0).map((segment) => ({ ...segment, value: -segment.value }))
    ];
    const used = column.ledger.consumption;
    const paid = averagePrice(site, bill, used);
    const side = across < 0.5 ? `left: ${(across + 1 / 48) * 100}%` : `right: ${(1 - across + 1 / 48) * 100}%`;
    return b2`<div class="look-tip tip" style=${side} aria-hidden="true">
            <b>${this.columnLabel(part, column)}</b>
            ${segments2.length > 1 ? segments2.map((segment) => this.entry(segment, this.money(segment.value, digits))) : A}
            <span class=${segments2.length > 1 ? "rule" : ""}
                ><span>${this.text("card.total")}</span><b>${this.money(bill.total, digits)}</b></span
            >
            ${column.future || !shows(this.config, "show_usage") ? A : b2`<span
                          ><span>${this.text(sells(site) ? "card.sold_total" : "card.used")}</span
                          ><span>${this.number(used, 0, used < 10 ? 2 : 1)}${site.unit ? ` ${site.unit}` : ""}</span></span
                      >`}
            ${paid === void 0 ? A : b2`<span><span>${this.text("card.average_price")}</span><span>${this.price(site, paid)}</span></span>`}
            ${opens && !column.future && this.hovered?.touch ? b2`<em>${this.text("card.open_again")}</em>` : A}
        </div>`;
  }
  /** Follows a mouse or a pen over the bars. A finger presses them instead. */
  hover(event, count) {
    if (event.pointerType === "touch") {
      return;
    }
    const index = Math.floor(alongBars(event) * count);
    if (index !== this.hovered?.index || this.hovered.touch) {
      this.hovered = { index, touch: false };
    }
  }
  /** A press on a bar opens its period. A finger has no hover, so its first press shows the popup and the second opens. */
  press(index, open) {
    const touch = this.touching;
    this.touching = false;
    if (touch && !(this.hovered?.touch && this.hovered.index === index)) {
      this.hovered = { index, touch };
      return;
    }
    open?.();
  }
  /** Where a moment is along the bars, in bars from the left, by its share of the bar it is in. */
  across(columns, at) {
    const index = columns.findIndex((column2) => at < column2.end);
    const column = columns[index];
    return column ? index + Math.max(at - column.start, 0) / (column.end - column.start) : columns.length;
  }
  /** Shows the period a bar stands for: a day's hour, a week's or a month's day, a year's month. */
  open(part, start) {
    const zone = this.zone();
    this.hovered = void 0;
    this.picked = part;
    this.offset = Math.round((periodStart(part, start, zone) - periodStart(part, Date.now(), zone)) / (BAR_HOURS[part] * HOUR_MS4));
  }
  /** The unit of consumption per hour. An energy's hours cancel out, so kWh an hour is kW. */
  rateUnit(site) {
    const power = /^(.*W)h$/.exec(site.unit ?? "")?.[1];
    return power ?? (site.unit ? `${site.unit}/h` : "/h");
  }
  bill(site, bill) {
    const config = this.config;
    const mode = this.options().tax;
    const several = this.several(site, bill);
    const rates = [...new Set(bill.elements.map((element) => element.element.tax).filter((rate) => rate > 0))];
    return b2`<div class="look-scroll list bill" style=${this.listStyle()}>
            <div class="lines">
                ${bill.elements.map(
      (element) => b2`
                        ${several ? b2`<div class="element">
                                      <span class="line-name" title=${element.element.name}
                                          ><i class="dot" style="background: ${element.color}"></i>${element.element.name}</span
                                      ><span>${this.money(element.value)}</span>
                                  </div>` : A}
                        ${listed(element, config.lines ?? "all").map(
        (item) => b2`<div class="item ${several ? "" : "flat"}">
                                    <span class="line-name" title=${item.item.name}
                                        >${item.color ? b2`<i class="dot" style="background: ${item.color}"></i>` : A}${item.item.name}</span
                                    ><span>${this.money(item.value)}</span>
                                </div>`
      )}
                    `
    )}
                <div class="rule"></div>
                ${mode === "separate" && bill.tax !== 0 ? b2`<div class="sum"><span>${this.text("card.before_tax")}</span><span>${this.money(bill.beforeTax)}</span></div>
                              <div class="sum">
                                  <span
                                      >${rates.length === 1 ? this.text("card.tax_rate").replace("{rate}", this.number(rates[0], 0, 2)) : this.text("card.tax")}</span
                                  ><span>${this.money(bill.tax)}</span>
                              </div>` : A}
                <div class="sum big">
                    <span>${this.text(mode === "none" && bill.tax !== 0 ? "card.total_before_tax" : "card.total")}</span
                    ><span>${this.money(bill.total)}</span>
                </div>
                ${mode === "included" && bill.tax !== 0 ? b2`<div class="sum small">
                              <span>${this.text("card.of_which_tax")}</span><span>${this.money(bill.tax)}</span>
                          </div>` : A}
            </div>
        </div>`;
  }
  /** Whether the bill is told by element: with more than one, or with removed items, which must not pass for the site's own. */
  several(site, bill) {
    return site.elements.length > 1 || bill.elements.some((element) => element.element.id === REMOVED);
  }
  /** The legend's entries. Without the bill they tell the colours, when a bar or a chart shows them. */
  legend(site, bill) {
    if (!shows(this.config, "show_share") && !shows(this.config, "show_chart")) {
      return A;
    }
    const entries = bill.elements.flatMap((element) => [
      ...this.several(site, bill) ? [{ name: element.element.name, value: element.value, color: element.color }] : [],
      ...element.items.filter((item) => item.color).map((item) => ({ name: item.item.name, value: item.value, color: item.color }))
    ]);
    return entries.length ? b2`${entries.map(
      (entry) => b2`<span
                          ><i class="dot" style="background: ${entry.color}"></i
                          ><span class="legend-name">${entry.name}</span>${this.money(entry.value)}</span
                      >`
    )}` : A;
  }
  // ---- Texts ----
  /** The period's name and what is said beside it. `within` a sentence a name has no capital of its own. */
  label(view, within2 = false) {
    const day = { weekday: "short", day: "numeric", month: "numeric" };
    const named = (key) => within2 ? this.text(key).toLocaleLowerCase(this.language()) : this.text(key);
    switch (view.period) {
      case "hour": {
        const time = (at) => clock(at, this.language(), this.zone());
        return [`${time(view.from)}\u2013${time(view.to)}`, this.format(view.from, day)];
      }
      case "day": {
        const back = Math.round((periodStart("day", Date.now(), this.zone()) - view.from) / (24 * HOUR_MS4));
        return back === 0 || back === 1 ? [named(back ? "card.yesterday" : "card.today"), this.format(view.from, day)] : [this.format(view.from, { ...day, year: "numeric" }), ""];
      }
      case "week": {
        const short = { day: "numeric", month: "numeric" };
        return [
          named("card.week").replace("{number}", String(weekNumber(view.from, this.zone()))),
          `${this.format(view.from, short)}\u2013${this.format(view.to - 1, short)}`
        ];
      }
      case "month": {
        const month = this.format(view.from, { month: "long", year: "numeric" });
        return [within2 ? month : this.capital(month), ""];
      }
      default:
        return [this.format(view.from, { year: "numeric" }), ""];
    }
  }
  capital(text) {
    return text.charAt(0).toLocaleUpperCase(this.language()) + text.slice(1);
  }
  columnLabel(part, column) {
    if (part === void 0 || part === "hour") {
      const time = (at) => clock(at, this.language(), this.zone());
      return `${time(column.start)}\u2013${time(column.end)}`;
    }
    return part === "month" ? this.capital(this.format(column.start, { month: "long", year: "numeric" })) : this.format(column.start, { weekday: "short", day: "numeric", month: "numeric" });
  }
  /**
   * A few labels under the bars, each with the place of the bar it is under: an hour's slots, every sixth hour of a day,
   * weekdays, days of a month, every other month of a year.
   */
  axis(view) {
    const columns = view.columns ?? [];
    const under = (label) => columns.map((column, place) => ({ place, label: label(column) }));
    switch (view.period) {
      case "hour": {
        const every = Math.ceil(columns.length / 4);
        return under((column) => clock(column.start, this.language(), this.zone())).filter((entry) => entry.place % every === 0);
      }
      case "day":
        return under((column) => String(hourOf(column.start, this.zone()))).filter(
          (entry) => Number(entry.label) % 6 === 0 || entry.place === columns.length - 1
        );
      case "week":
        return under((column) => this.format(column.start, { weekday: "short" }));
      case "year":
        return under((column) => this.format(column.start, { month: "short" })).filter((entry) => entry.place % 2 === 0);
      default: {
        const places = [0, 1, 2, 3, 4].map((step) => Math.round(step * (columns.length - 1) / 4));
        return under((column) => this.format(column.start, { day: "numeric" })).filter((entry) => places.includes(entry.place));
      }
    }
  }
  price(site, value) {
    return `${this.number(value, 2)} ${site.price_unit}`;
  }
  static get styles() {
    return [
      cardStyles,
      i`
                .now {
                    flex: none;
                    font-size: 13px;
                    line-height: 20px;
                    white-space: nowrap;
                    color: var(--secondary-text-color);
                }
                .amounts {
                    display: flex;
                    align-items: center;
                    gap: 8px;
                }
                .amount {
                    flex: 1 1 0;
                    min-width: 0;
                    text-align: center;
                }
                .period {
                    font-size: 14px;
                    line-height: 20px;
                    white-space: nowrap;
                }
                .period span {
                    margin-inline-start: 6px;
                    font-size: 12px;
                    color: var(--secondary-text-color);
                }
                .amount > div:nth-child(2) {
                    height: 30px;
                }
                .facts {
                    height: 16px;
                    font-size: 12px;
                    line-height: 16px;
                    color: var(--secondary-text-color);
                    white-space: nowrap;
                    overflow: hidden;
                    text-overflow: ellipsis;
                }
                /* Cut, it would say nothing. The total has it as its tooltip. */
                .narrow .fees {
                    display: none;
                }
                .estimate {
                    box-sizing: border-box;
                    height: ${ESTIMATE}px;
                    padding: 8px 10px;
                    border-radius: 12px;
                    background: var(--utility-ground);
                    font-size: 13px;
                    line-height: 20px;
                }
                .row {
                    display: flex;
                    justify-content: space-between;
                    gap: 8px;
                    white-space: nowrap;
                }
                .row-label,
                .line-name,
                .legend-name {
                    min-width: 0;
                    overflow: hidden;
                    text-overflow: ellipsis;
                    white-space: nowrap;
                }
                .row-label {
                    color: var(--secondary-text-color);
                }
                .row-value {
                    flex: none;
                    font-variant-numeric: tabular-nums;
                }
                .progress {
                    position: relative;
                    margin: 5px 0;
                }
                .progress div {
                    height: 4px;
                    border-radius: 2px;
                    overflow: hidden;
                    background: var(--utility-track);
                }
                .progress i {
                    display: block;
                    height: 100%;
                    border-radius: 2px;
                    background: var(--primary-color);
                    transition: width var(--utility-slide);
                }
                /* How much of the period has passed. */
                .progress u {
                    position: absolute;
                    top: -3px;
                    width: 2px;
                    height: 10px;
                    margin-inline-start: -1px;
                    border-radius: 1px;
                    background: var(--primary-text-color);
                }
                .change.worse {
                    color: var(--error-color, #db4437);
                }
                .change.better {
                    color: var(--success-color, #43a047);
                }
                .share {
                    position: relative;
                }
                .share .tip {
                    top: 12px;
                }
                .share-bar {
                    display: flex;
                    height: 8px;
                    border-radius: 4px;
                    overflow: hidden;
                    background: var(--utility-track);
                }
                .share-bar i {
                    transition: width var(--utility-slide);
                }
                .share-bar.against {
                    height: 5px;
                    margin-top: 3px;
                }
                /* The chart takes the spare room, and gives way to the least it can be drawn in once the list has. */
                .chart {
                    flex: 1 1 auto;
                    min-height: ${chartHeight(CHART_ROWS[0])}px;
                }
                .held .list {
                    flex: 0 1000 auto;
                    min-height: min(${LIST_LEAST}px, var(--listed, ${LIST_LEAST}px));
                }
                .bars {
                    display: flex;
                    padding: 0 ${PLOT_SIDE}px;
                    align-items: flex-end;
                    gap: 2px;
                }
                .bars.dense {
                    gap: 1px;
                }
                .grid {
                    position: absolute;
                    left: 0;
                    right: 0;
                    border-top: 1px solid var(--plot-grid);
                    pointer-events: none;
                }
                .grid.zero {
                    border-top-color: var(--secondary-text-color);
                }
                .column {
                    position: relative;
                    flex: 1 1 0;
                    min-width: 0;
                    height: 100%;
                    display: flex;
                    flex-direction: column-reverse;
                }
                .column.lit {
                    background: var(--utility-lit);
                }
                .column i {
                    display: block;
                    flex: none;
                }
                button.column:focus-visible {
                    outline: 2px solid var(--primary-color);
                    outline-offset: -2px;
                }
                .stack {
                    position: absolute;
                    left: 0;
                    right: 0;
                    display: flex;
                }
                .stack.up {
                    flex-direction: column-reverse;
                }
                .stack.down {
                    flex-direction: column;
                }
                .column .net {
                    position: absolute;
                    left: -1px;
                    right: -1px;
                    height: 2px;
                    margin-bottom: -1px;
                    border-radius: 1px;
                    background: var(--primary-text-color);
                }
                /* The part under way is still growing. */
                .column.current > * {
                    opacity: 0.55;
                }
                .frame > .tip {
                    top: 4px;
                }
                .usage-line {
                    position: absolute;
                    inset: 0 ${PLOT_SIDE}px;
                    width: calc(100% - ${2 * PLOT_SIDE}px);
                    height: 100%;
                    pointer-events: none;
                }
                .usage-line polyline {
                    fill: none;
                    stroke: var(--utility-cost-usage-color, var(--primary-text-color));
                    /* See-through, so a busy line doesn't hide the bars under it. */
                    stroke-opacity: 0.8;
                    stroke-width: 1.5px;
                    stroke-linejoin: round;
                    stroke-linecap: round;
                    vector-effect: non-scaling-stroke;
                }
                .legend-name {
                    margin-inline-end: 0.3em;
                }
                .legend {
                    display: flex;
                    flex-wrap: wrap;
                    gap: 0 14px;
                    font-size: 12px;
                    line-height: 20px;
                    color: var(--secondary-text-color);
                }
                .legend > span {
                    display: flex;
                    align-items: center;
                    min-width: 0;
                    max-width: 100%;
                    white-space: nowrap;
                }
                /* Its own block, so the first line's and the last one's padding count in the height measured. */
                /* On the baseline by itself, which is a pixel under the middle of the capitals. */
                .bill .dot {
                    position: relative;
                    top: -1px;
                }
                .bill .lines {
                    display: flow-root;
                }
                .element,
                .item,
                .sum {
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    gap: 8px;
                    line-height: 20px;
                }
                .element span:last-child,
                .item span:last-child,
                .sum span:last-child {
                    flex: none;
                    font-variant-numeric: tabular-nums;
                    white-space: nowrap;
                }
                .element {
                    font-weight: 500;
                    padding: calc(6px - var(--tight, 0px) / 2) 0 calc(2px - var(--tight, 0px) / 2);
                }
                .element:first-child {
                    padding-top: 0;
                }
                .item {
                    padding: calc(2px - var(--tight, 0px) / 2) 0;
                    padding-inline-start: 13px;
                    color: var(--secondary-text-color);
                }
                .item.flat {
                    padding-inline-start: 0;
                }
                .bill .rule {
                    border-top: 1px solid var(--divider-color);
                    margin: 8px 0 4px;
                }
                .sum {
                    padding: calc(2px - var(--tight, 0px) / 2) 0;
                }
                .sum.big {
                    font-size: 16px;
                }
                .sum.small {
                    font-size: 12px;
                    color: var(--secondary-text-color);
                }
                @media (prefers-reduced-motion: reduce) {
                    .progress i,
                    .share-bar i {
                        transition: none;
                    }
                }
            `
    ];
  }
};
__decorateClass([
  r5()
], UtilityCostCard.prototype, "view", 2);
__decorateClass([
  r5()
], UtilityCostCard.prototype, "picked", 2);
__decorateClass([
  r5()
], UtilityCostCard.prototype, "offset", 2);
__decorateClass([
  r5()
], UtilityCostCard.prototype, "sharing", 2);
__decorateClass([
  r5()
], UtilityCostCard.prototype, "hovered", 2);
__decorateClass([
  r5()
], UtilityCostCard.prototype, "listed", 2);
if (!customElements.get("utility-cost-card")) {
  console.info(
    `%c  UTILITY-COST-CARD 
%c  ${CARD_VERSION}    `,
    "color: lightblue; font-weight: bold; background: black",
    "color: white; font-weight: bold; background: dimgray"
  );
  const registry = window;
  registry.customCards = registry.customCards ?? [];
  registry.customCards.push({
    type: "utility-cost-card",
    name: translate(browserLanguage(), "common.name"),
    description: translate(browserLanguage(), "common.description"),
    documentationURL: "https://github.com/jesmak/utility_cost_tracker#utility-cost-card",
    preview: true
  });
  customElements.define("utility-cost-card", UtilityCostCard);
}
export {
  UtilityCostCard
};
