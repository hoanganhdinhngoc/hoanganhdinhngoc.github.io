(function (BB) {
  'use strict';

  var PROFILES = {
    BB: function (vId, accent) {
      var isFast = vId === 'FAST_BB';
      return '<g stroke="' + accent + '" stroke-width="1.35" fill="none">' +
        '<polygon points="6,36 22,42 132,42 154,30 144,29 128,32 18,32" fill="#0d1822"/>' +
        '<rect x="34" y="26" width="22" height="6" fill="#132230"/>' +
        '<line x1="20" y1="28" x2="34" y2="28" stroke-width="2"/>' +
        '<rect x="58" y="14" width="26" height="18" fill="#162838"/>' +
        '<rect x="65" y="7" width="12" height="7" fill="#1b3246"/>' +
        '<line x1="71" y1="2" x2="71" y2="7"/>' +
        '<polygon points="90,32 95,18 103,18 106,32" fill="#132230"/>' +
        '<rect x="112" y="24" width="18" height="8" fill="#162838"/>' +
        '<line x1="130" y1="26" x2="' + (isFast ? '152' : '148') + '" y2="24" stroke-width="2.1"/>' +
        '<rect x="104" y="27" width="14" height="5" fill="#162838"/>' +
        '<line x1="118" y1="29" x2="134" y2="27" stroke-width="1.8"/>' +
        '<line x1="4" y1="42" x2="156" y2="42" stroke="rgba(122,220,255,0.4)" stroke-dasharray="4 3"/>' +
      '</g>';
    },
    CV: function (vId, accent) {
      var isFleet = vId === 'FLEET_CV';
      return '<g stroke="' + accent + '" stroke-width="1.35" fill="none">' +
        '<polygon points="8,36 18,42 138,42 148,34 152,27 10,27" fill="#0d1822"/>' +
        '<rect x="8" y="24" width="' + (isFleet ? '144' : '136') + '" height="4" fill="#192e40"/>' +
        '<rect x="78" y="12" width="24" height="12" fill="#132432"/>' +
        '<rect x="84" y="6" width="12" height="6" fill="#1b3246"/>' +
        '<line x1="90" y1="2" x2="90" y2="6"/>' +
        '<polygon points="34,24 44,20 50,24" fill="' + accent + '"/>' +
        '<polygon points="56,24 66,20 72,24" fill="' + accent + '"/>' +
        '<line x1="4" y1="42" x2="156" y2="42" stroke="rgba(122,220,255,0.4)" stroke-dasharray="4 3"/>' +
      '</g>';
    },
    CA: function (vId, accent) {
      var isAegis = vId === 'AEGIS_CA';
      return '<g stroke="' + accent + '" stroke-width="1.35" fill="none">' +
        '<polygon points="10,36 20,42 130,42 150,28 134,31 18,32" fill="#0d1822"/>' +
        '<rect x="34" y="27" width="18" height="5" fill="#132230"/>' +
        '<line x1="20" y1="29" x2="34" y2="29" stroke-width="1.8"/>' +
        '<polygon points="60,32 66,15 88,15 96,32" fill="#162838"/>' +
        (isAegis
          ? '<polygon points="71,19 78,19 80,25 69,25" stroke="#7adcff" fill="rgba(122,220,255,0.22)"/>'
          : '<line x1="76" y1="8" x2="76" y2="15"/><line x1="69" y1="10" x2="83" y2="10"/>') +
        '<rect x="108" y="26" width="14" height="6" fill="#162838"/>' +
        '<line x1="122" y1="28" x2="138" y2="26" stroke-width="1.8"/>' +
        '<line x1="4" y1="42" x2="156" y2="42" stroke="rgba(122,220,255,0.4)" stroke-dasharray="4 3"/>' +
      '</g>';
    },
    DD: function (vId, accent) {
      var isDdg = vId === 'DDG_MISSILE';
      return '<g stroke="' + accent + '" stroke-width="1.35" fill="none">' +
        '<polygon points="14,36 24,42 128,42 146,29 124,32 22,33" fill="#0d1822"/>' +
        '<polygon points="56,32 64,17 86,17 92,32" fill="#162838"/>' +
        '<line x1="74" y1="8" x2="74" y2="17"/>' +
        '<rect x="104" y="28" width="12" height="5" fill="#162838"/>' +
        '<line x1="116" y1="30" x2="132" y2="28" stroke-width="1.7"/>' +
        (isDdg
          ? '<rect x="34" y="29" width="18" height="4" fill="#1d354a"/><line x1="40" y1="29" x2="46" y2="19" stroke="#ff9e40"/>'
          : '<circle cx="38" cy="34" r="3" stroke="#6bfacc"/>') +
        '<line x1="4" y1="42" x2="156" y2="42" stroke="rgba(122,220,255,0.4)" stroke-dasharray="4 3"/>' +
      '</g>';
    },
    FSG: function (vId, accent) {
      return '<g stroke="' + accent + '" stroke-width="1.35" fill="none">' +
        '<polygon points="22,37 30,42 120,42 138,31 112,33 28,34" fill="#0d1822"/>' +
        '<polygon points="58,33 68,20 92,20 100,33" fill="#162838"/>' +
        '<line x1="78" y1="12" x2="78" y2="20"/>' +
        '<polygon points="106,33 114,27 120,33" fill="#192e40"/>' +
        '<line x1="118" y1="29" x2="130" y2="27" stroke-width="1.5"/>' +
        '<line x1="4" y1="42" x2="156" y2="42" stroke="rgba(122,220,255,0.4)" stroke-dasharray="4 3"/>' +
      '</g>';
    },
    SS: function (vId, accent) {
      var isSsgn = vId === 'SSGN_MISSILE';
      return '<g stroke="' + accent + '" stroke-width="1.35" fill="none">' +
        '<rect x="14" y="29" width="130" height="11" rx="5.5" fill="#0f1d28"/>' +
        '<rect x="64" y="16" width="22" height="13" rx="2" fill="#162838"/>' +
        '<line x1="72" y1="9" x2="72" y2="16"/>' +
        '<line x1="78" y1="11" x2="78" y2="16"/>' +
        '<polygon points="14,29 8,23 18,23 22,29" fill="#162838"/>' +
        (isSsgn ? '<rect x="92" y="27" width="20" height="3" fill="#ff9e40"/>' : '<line x1="124" y1="34" x2="148" y2="34" stroke="#57f2c7" stroke-dasharray="3 2"/>') +
        '<line x1="4" y1="34" x2="156" y2="34" stroke="rgba(122,220,255,0.5)" stroke-dasharray="4 3"/>' +
      '</g>';
    }
  };

  BB.ShipArt = {
    getImageUrl: function (variantId) {
      return (BB.ASSET_MANIFEST && BB.ASSET_MANIFEST.images && BB.ASSET_MANIFEST.images.ships &&
        BB.ASSET_MANIFEST.images.ships[variantId]) || null;
    },

    renderThumbnailHtml: function (variantId, altText, extraClass) {
      var imgUrl = BB.ShipArt.getImageUrl(variantId);
      if (imgUrl) {
        return '<img class="ship-thumb-img ' + (extraClass || '') + '" src="' + imgUrl + '" alt="' + (altText || variantId) + '">';
      }
      var v = BB.getVariant(variantId);
      var classId = v ? v.classId : 'BB';
      var accent = classId === 'CV' ? '#7adcff' : (classId === 'SS' ? '#57f2c7' : (classId === 'BB' ? '#ffd15c' : '#88ffee'));
      var body = (PROFILES[classId] || PROFILES.BB)(variantId, accent);
      return '<svg class="ship-thumb-svg ' + (extraClass || '') + '" viewBox="0 0 160 52" xmlns="http://www.w3.org/2000/svg" aria-label="' + (altText || variantId) + '">' +
        '<rect x="0.5" y="0.5" width="159" height="51" fill="#04080d" stroke="rgba(136,255,238,0.22)"/>' +
        body +
      '</svg>';
    }
  };
})(window.BB = window.BB || {});
