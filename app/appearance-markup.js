export function prepareAppearanceMarkup(markup,iconBase='/app/neuroartan/registry/icons/public/assets'){
 return markup
  .replaceAll('home-platform-theme__mode-option"','ui-radio-list__item"')
  .replaceAll('home-platform-theme__mode-grid"','ui-radio-list"')
  .replaceAll('</span>\n        </button>','</span><span class="ui-radio-list__indicator" aria-hidden="true"></span>\n        </button>')
  .replace('class="home-platform-theme__section-toggle-icon" aria-hidden="true">⌄',`class="home-platform-theme__section-toggle-icon" aria-hidden="true"><img class="ui-icon-theme-aware" width="16" height="16" src="${iconBase}/core/navigation/chevron/chevron-down.svg" alt="">`);
}
