<template>
  <!-- Atziri Exchange: Shift + Space hub, styled exactly like the Atziri Regex page (skin "braise") -->
  <div class="ar-hub" @click.stop>
    <header class="ar-top">
      <div class="ar-settings-btn ar-top-actions">
        <!-- also in the detached window: the settings open there -->
        <button
          type="button"
          :title="tr('Paramètres', 'Settings')"
          @click="openSettings"
        >
          <i class="fas fa-cog"></i>
          <span>{{ tr("Paramètres", "Settings") }}</span>
        </button>
        <!-- own window, movable to a second screen -->
        <button
          type="button"
          :title="
            isHubWindow
              ? tr(
                  'Remettre la page dans l\'overlay du jeu',
                  'Put the page back into the game overlay',
                )
              : tr(
                  'Ouvrir cette page dans sa propre fenêtre (2e écran…)',
                  'Open this page in its own window (second screen…)',
                )
          "
          @click="toggleDetach"
        >
          <i
            :class="
              isHubWindow
                ? 'fas fa-compress-alt'
                : 'fas fa-external-link-square-alt'
            "
          ></i>
          <span>{{
            isHubWindow ? tr("Rattacher", "Attach") : tr("Détacher", "Detach")
          }}</span>
        </button>
      </div>
      <div class="ar-brand">
        <img
          class="ar-logo"
          :src="brandIconUrl(brand.icon)"
          alt=""
          width="64"
          height="64"
        />
        <!-- only "Atziri": the open tab is already underlined, and a name of
             varying width would shift the tabs -->
        <h1 class="ar-h1"></h1>
      </div>
      <ConverterBox class="ar-converter-pos" />
      <nav ref="tabsNav" class="ar-tabs" role="tablist">
        <!-- sliding underline under the open tab (style "Bento") -->
        <span class="ar-tab-ind" :style="tabInd" aria-hidden="true"></span>
        <!-- tabs in the player's order (drag a tab to move it) -->
        <button
          v-for="tb in orderedTabs"
          :key="tb.id"
          type="button"
          role="tab"
          draggable="true"
          :class="{ 'ar-tab-drop': tabDrop === tb.id }"
          :aria-selected="
            hubTab === tb.id ||
            (tabGroup(tb.id) !== undefined &&
              tabGroup(tb.id) === tabGroup(hubTab))
          "
          @click="
            hubTab = tabGroup(tb.id) ? groupLastTab(tabGroup(tb.id)!) : tb.id
          "
          @dragstart="onTabDragStart(tb.id, $event)"
          @dragover.prevent="tabDrop = tb.id"
          @dragleave="tabDrop = tabDrop === tb.id ? null : tabDrop"
          @drop.prevent="onTabDrop(tb.id)"
          @dragend="tabDrop = null"
        >
          <i class="fas ar-tabfa" :class="tb.icon"></i>{{ tb.label }}
          <span
            v-if="tb.id === 'market' && alertCount"
            class="ar-badge"
            :title="tr('Alertes de prix', 'Price alerts')"
            >{{ alertCount }}</span
          >
        </button>
        <!-- Historique: icon only, far right -->
        <button
          type="button"
          role="tab"
          class="ar-tab-icononly"
          :title="tr('Historique et rentabilité', 'History and profit')"
          :aria-selected="hubTab === 'history'"
          @click="hubTab = 'history'"
        >
          <i class="fas fa-history ar-tabfa"></i>
        </button>
      </nav>
    </header>

    <!-- New Atziri Exchange installer published on GitHub -->
    <a
      v-if="atziriUpdate && atziriUpdate.build > updateDismissed"
      class="ar-update"
      :href="atziriUpdate.url"
      target="_blank"
      rel="noreferrer"
    >
      <i class="fas fa-download"></i>
      {{
        tr(
          "Nouvelle version d'Atziri Exchange disponible : clique pour la télécharger.",
          "A new Atziri Exchange version is available: click to download it.",
        )
      }}
      <button
        type="button"
        class="ar-update-x"
        :title="
          tr(
            'Masquer jusqu’à la prochaine version',
            'Hide until the next version',
          )
        "
        @click.prevent.stop="dismissUpdate"
      >
        ✕
      </button>
    </a>

    <!-- Atziri Exchange: the saved data is in danger: say it on the page -->
    <div v-if="wrongAddress" class="ar-update ar-alert">
      <i class="fas fa-exclamation-triangle"></i>
      {{
        tr(
          `Atziri n'a pas pu utiliser son adresse habituelle (port ${ATZIRI_PORT} occupé) : tes données (farm, craft, favoris…) ne sont pas visibles et ce que tu saisis maintenant ne sera pas gardé. Ferme Atziri (et ce qui utilise ce port), puis relance-le.`,
          `Atziri could not use its usual address (port ${ATZIRI_PORT} busy): your data (farm, craft, favorites…) is not visible and what you type now will not be kept. Close Atziri (and whatever uses this port), then start it again.`,
        )
      }}
    </div>
    <div v-if="storageError" class="ar-update ar-alert">
      <i class="fas fa-exclamation-triangle"></i>
      {{
        tr(
          "Un enregistrement a échoué (stockage plein ou indisponible) : la dernière modification risque d'être perdue au redémarrage. Fais une sauvegarde dans Atziri réglage.",
          "A save failed (storage full or unavailable): the last change may be lost on restart. Make a backup in Atziri settings.",
        )
      }}
    </div>

    <!-- One web page per tab, loaded the first time the tab is opened, then
         kept alive (v-show) so each keeps its state -->
    <template v-for="tab in WEB_TABS" :key="tab.id">
      <WebPane
        v-if="openedTabs.has(tab.id)"
        v-show="hubTab === tab.id"
        :tab="tab"
      />
    </template>

    <FarmPane v-show="hubTab === 'farm' && farmView === 'journal'" />
    <!-- Farm > Stats: profit curve and comparison of the sessions -->
    <FarmStatsPane v-if="hubTab === 'farm' && farmView === 'stats'" />
    <FarmSetupPane
      v-show="hubTab === 'farm' && farmView === 'setup' && !farmNoteId"
    />
    <!-- Atziri Exchange: "Note" page of a Setup farm card -->
    <CraftMethodsPane
      v-if="farmNoteId"
      v-show="hubTab === 'farm' && farmView === 'setup'"
      :note-id="farmNoteId"
      :note-title="farmNoteTitle"
      @close="openNoteCardId = null"
    />
    <StatsPane v-show="hubTab === 'stats'" />
    <CraftPane v-show="hubTab === 'crafttrack'" />
    <CraftMethodsPane v-show="hubTab === 'methods'" />
    <HistoryPane v-if="hubTab === 'history'" />
    <WellPane v-if="hubTab === 'well'" />
    <RunesPane v-if="hubTab === 'runes'" />
    <!-- Regex > Regex FR: the Atziri Regex page, kept alive once opened -->
    <RegexPane v-if="regexOpened" v-show="hubTab === 'regex'" />

    <div v-show="hubTab === 'market'" class="ar-body">
      <fieldset class="ar-nav">
        <!-- header fixed in the frame: only the list below scrolls -->
        <div class="ar-nav-legend">
          <span>{{ tr("Catégories", "Categories") }}</span>
          <!-- reload the prices from poe.ninja, skipping the caches -->
          <button
            type="button"
            class="ar-refresh"
            :disabled="refreshing"
            :title="
              tr(
                'Actualiser les prix (poe.ninja)',
                'Refresh prices (poe.ninja)',
              )
            "
            @click="refreshMarket"
          >
            <i
              class="fas fa-arrows-rotate"
              :class="{ 'fa-spin': refreshing }"
            ></i>
          </button>
        </div>
        <div class="ar-nav-list">
        <button
          type="button"
          :aria-pressed="selectedType === FAV_TYPE"
          @click="selectedType = FAV_TYPE"
        >
          <i class="fas fa-star ar-catico ar-star-ico"></i>
          <span>{{ tr("Favoris", "Favorites") }}</span>
          <span v-if="alertCount" class="ar-badge ml-auto">{{
            alertCount
          }}</span>
        </button>
        <!-- drag and drop to reorder (remembered) -->
        <button
          v-for="cat in orderedCategories"
          :key="cat.type"
          type="button"
          draggable="true"
          class="ar-cat"
          :class="{ 'is-drop': dropTarget === cat.type }"
          :aria-pressed="cat.type === selectedType"
          @click="selectedType = cat.type"
          @dragstart="onDragStart(cat.type, $event)"
          @dragover.prevent="dropTarget = cat.type"
          @dragleave="dropTarget = dropTarget === cat.type ? null : dropTarget"
          @drop.prevent="onDrop(cat.type)"
          @dragend="dropTarget = null"
        >
          <img
            v-if="categoryIcon(cat.type)"
            :src="categoryIcon(cat.type)"
            alt=""
            class="ar-catico"
          />
          <span>{{ categoryLabel(cat.type) }}</span>
        </button>
        </div>
      </fieldset>

      <section class="ar-main">
        <div class="ar-main-head">
          <h2>{{ categoryLabel(selectedType) }}</h2>
          <div class="ar-sub">
            {{ tr("7 j", "7 d") }} · {{ leagueName }}
            <template v-if="updatedAtText"> · {{ updatedAtText }}</template>
            · poe.ninja{{ isLive ? tr(" (direct)", " (live)") : "" }}
          </div>
          <div v-if="selectedType === FAV_TYPE" class="ar-fav-settings">
            {{
              tr(
                "Alerte si le prix bouge de plus de",
                "Alert when the price moves more than",
              )
            }}
            <input
              v-model.number="alertThreshold"
              type="number"
              min="1"
              class="ar-search ar-threshold"
            />
            {{
              tr(
                "% depuis l'ajout aux favoris.",
                "% since it was added to favorites.",
              )
            }}
            <label class="ar-fav-toast">
              <input v-model="toastEnabled" type="checkbox" />
              {{ tr("Bandeau en jeu", "In-game banner") }}
            </label>
            <span class="ar-muted">{{
              tr(
                "Prix relus toutes les 10 min, même hub fermé. Clic sur une alerte : remise à zéro. Clic droit sur l'étoile : seuil et sens propres à l'objet.",
                "Prices re-read every 10 min, even with the hub closed. Click an alert: reset. Right click the star: own threshold and direction.",
              )
            }}</span>
          </div>
        </div>

        <input
          v-model.trim="search"
          type="text"
          class="ar-search"
          :placeholder="tr('Rechercher des objets...', 'Search items...')"
          spellcheck="false"
        />

        <div v-if="!rows.length" class="ar-empty">
          <template v-if="loading">{{
            tr("Chargement des prix…", "Loading prices…")
          }}</template>
          <template v-else-if="!categories.length">{{
            tr(
              "Aucun prix disponible pour cette ligue.",
              "No prices for this league.",
            )
          }}</template>
          <template
            v-else-if="selectedType === FAV_TYPE && !favorites.length"
            >{{
              tr(
                "Clique sur l'étoile d'un objet pour l'ajouter à tes favoris.",
                "Click the star of an item to add it to your favorites.",
              )
            }}</template
          >
          <template v-else>{{
            tr("Aucun objet trouvé.", "No item found.")
          }}</template>
        </div>

        <div v-else class="ar-table">
          <div class="ar-row ar-row--head">
            <div>{{ tr("Objet", "Item") }}</div>
            <button
              type="button"
              class="ar-sort ar-price"
              @click="setSort('price')"
            >
              <span>Divine{{ sortMark("price") }}</span>
              <span>Chaos</span>
            </button>
            <button type="button" class="ar-sort" @click="setSort('volume')">
              Volume{{ sortMark("volume") }}
            </button>
            <div class="ar-center">{{ tr("Historique", "History") }}</div>
            <button type="button" class="ar-sort" @click="setSort('change')">
              {{ tr("7 j", "7 d") }}{{ sortMark("change") }}
            </button>
          </div>
          <div class="ar-list">
            <div
              v-for="row in rows"
              :key="row.key"
              class="ar-row"
              :title="row.refName"
            >
              <div class="ar-item">
                <button
                  type="button"
                  class="ar-star"
                  :class="{ 'is-on': row.isFav }"
                  :title="
                    row.isFav
                      ? tr('Retirer des favoris', 'Remove from favorites')
                      : tr('Ajouter aux favoris', 'Add to favorites')
                  "
                  @click="toggleFav(row)"
                  @contextmenu.prevent="openFavEdit(row, $event)"
                >
                  <i :class="row.isFav ? 'fas fa-star' : 'far fa-star'"></i>
                </button>
                <img v-if="row.icon" :src="row.icon" class="ar-icon" />
                <span
                  v-if="hasTradeLink(row)"
                  class="truncate ar-unique-link"
                  :title="
                    row.ns === 'UNIQUE'
                      ? tr(
                          'Voir cet unique sur le site de trade',
                          'Open this unique on the trade site',
                        )
                      : tr(
                          'Voir cet objet sur le site de trade',
                          'Open this item on the trade site',
                        )
                  "
                  @click="openUniqueOnTrade(row)"
                  >{{ row.name }} <i class="fas fa-external-link-alt"></i
                ></span>
                <span v-else class="truncate">{{ row.name }}</span>
                <!-- Favorites: price when starred -> now, alert threshold -->
                <span
                  v-if="selectedType === FAV_TYPE && row.isFav"
                  class="ar-fav-move"
                  :title="
                    tr(
                      'Prix de départ → prix actuel · seuil d\'alerte (clic droit sur l\'étoile pour changer)',
                      'Starting price → current price · alert threshold (right click the star to change)',
                    )
                  "
                  >{{ row.favFrom }} → {{ row.favTo }} ·
                  {{ row.favThreshold }} %{{
                    row.favDir === "up"
                      ? " ▲"
                      : row.favDir === "down"
                        ? " ▼"
                        : " ▲▼"
                  }}</span
                >
                <button
                  v-if="row.alert"
                  type="button"
                  class="ar-alert"
                  :class="row.sinceFav >= 0 ? 'ar-ok' : 'ar-bad'"
                  :title="
                    tr(
                      'Variation depuis l\'ajout aux favoris (clic : remettre à zéro)',
                      'Change since added to favorites (click: reset)',
                    )
                  "
                  @click="ackAlert(row)"
                >
                  {{ row.sinceFav >= 0 ? "▲ +" : "▼ "
                  }}{{ row.sinceFav.toFixed(0) }} %
                </button>
              </div>
              <!-- Divine Orbs on the left, Chaos Orbs on the right -->
              <div class="ar-price">
                <div class="ar-price-cell">
                  <template v-if="row.divText">
                    {{ row.divText }}
                    <img src="/images/divine.png" class="ar-cur" />
                  </template>
                </div>
                <div class="ar-price-cell ar-price-chaos">
                  {{ row.chaosText }}
                  <img :src="row.chaosIcon" class="ar-cur" />
                </div>
              </div>
              <div class="ar-num ar-muted">{{ row.volumeText }}</div>
              <div class="ar-spark">
                <svg viewBox="0 0 100 24" preserveAspectRatio="none">
                  <polyline
                    :points="row.sparkPoints"
                    fill="none"
                    :stroke="row.change >= 0 ? '#9cc46f' : '#d9584a'"
                    stroke-width="1.6"
                    vector-effect="non-scaling-stroke"
                  />
                </svg>
              </div>
              <div class="ar-num" :class="row.change >= 0 ? 'ar-ok' : 'ar-bad'">
                {{ row.change >= 0 ? "+" : "" }}{{ row.change.toFixed(2) }} %
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
    <!-- Favorites: own threshold / direction of one item -->
    <div
      v-if="favEdit"
      class="ar-fav-edit-back"
      @click.self="favEdit = null"
      @contextmenu.prevent="favEdit = null"
    >
      <div
        class="ar-fav-edit"
        :style="{ left: `${favEdit.x}px`, top: `${favEdit.y}px` }"
      >
        <div class="ar-fav-edit-title">
          <i class="fas fa-star"></i>
          <span class="truncate">{{ favEdit.name }}</span>
          <button type="button" class="ar-fav-edit-x" @click="favEdit = null">
            ✕
          </button>
        </div>
        <div>
          {{ tr("Seuil :", "Threshold:") }}
          <input
            v-model.number="favEdit.threshold"
            type="number"
            min="1"
            class="ar-search ar-threshold"
            :placeholder="String(alertThreshold)"
            @keydown.enter="saveFavEdit"
          />
          %
          <span class="ar-muted">{{
            tr(
              `(vide = seuil global ${alertThreshold} %)`,
              `(empty = global threshold ${alertThreshold} %)`,
            )
          }}</span>
        </div>
        <div class="ar-fav-edit-dir">
          <label
            ><input v-model="favEdit.dir" type="radio" value="both" />
            {{ tr("hausse + baisse", "up + down") }}</label
          >
          <label
            ><input v-model="favEdit.dir" type="radio" value="up" />
            {{ tr("hausse", "up") }}</label
          >
          <label
            ><input v-model="favEdit.dir" type="radio" value="down" />
            {{ tr("baisse", "down") }}</label
          >
        </div>
        <div class="ar-muted">
          {{
            tr(
              `Prix de départ : ${favEdit.from} (ajouté le ${favEdit.added})`,
              `Starting price: ${favEdit.from} (added ${favEdit.added})`,
            )
          }}
        </div>
        <div class="ar-fav-edit-btns">
          <button type="button" class="ar-fav-edit-ok" @click="saveFavEdit">
            {{ tr("Enregistrer", "Save") }}
          </button>
          <button type="button" @click="resetFavEdit">
            {{ tr("Remettre à zéro", "Reset") }}
          </button>
        </div>
      </div>
    </div>
    <ConfirmBox />
  </div>
</template>

<script setup lang="ts">
import {
  computed,
  inject,
  nextTick,
  onMounted,
  onUnmounted,
  ref,
  shallowRef,
  watch,
} from "vue";
import { AppConfig } from "@/web/Config";
import { tr, isFrench, dateLocale } from "@/web/atziri-lang";
import type { WidgetManager } from "./interfaces";
import {
  hubTab,
  hubVisible,
  farmView,
  tabGroup,
  groupLastTab,
  WEB_TABS,
  openInHub,
  isDetachedHub,
  type HubTab,
} from "./atziri-hub";
import { poeWebApi } from "@/web/Config";
import WebPane from "./WebPane.vue";
import FarmPane from "./FarmPane.vue";
import FarmSetupPane from "./FarmSetupPane.vue";
import FarmStatsPane from "./FarmStatsPane.vue";
import StatsPane from "./StatsPane.vue";
import CraftPane from "./CraftPane.vue";
import CraftMethodsPane from "./CraftMethodsPane.vue";
import { setups, openNoteCardId } from "./atziri-farm-setup";
import { farmNoteOf } from "./atziri-craft-methods";
import ConfirmBox from "./ConfirmBox.vue";
import { brand, brandIconUrl } from "@/web/atziri-brand";
import HistoryPane from "./HistoryPane.vue";
import WellPane from "./WellPane.vue";
import RunesPane from "./RunesPane.vue";
import RegexPane from "./RegexPane.vue";
import ConverterBox from "./ConverterBox.vue";
import {
  ninjaExchangeRates,
  ninjaIconUrl,
  type NinjaExchangeData,
} from "./atziri-ninja";
import { setRates, registerRatesRefresher } from "./atziri-money";
import { storageError, onWrongAddress, ATZIRI_PORT } from "@/web/atziri-storage";
import {
  favorites,
  alertThreshold,
  favKey,
  toggleFavorite,
  acknowledgeAlert,
  changeSince,
  setFavoriteOptions,
  alertSign,
  thresholdOf,
  toastEnabled,
  checkAlerts,
  type AlertDir,
  type Favorite,
} from "./atziri-favorites";
import {
  usePoeninja,
  displayRounding,
  type MarketCategory,
  type MarketLine,
} from "@/web/background/Prices";
import { useLeagues } from "@/web/background/Leagues";
import { ITEM_BY_REF } from "@/assets/data";
import { Host } from "@/web/background/IPC";

const CATEGORY_LABELS: Record<string, string> = {
  Currency: "Objets monétaires",
  Fragments: "Fragments",
  Abyss: "Abysse",
  UncutGems: "Gemmes brutes",
  LineageSupportGems: "Gemmes de lignée",
  Essences: "Essences",
  Ultimatum: "Noyaux d'âme",
  Idols: "Idoles",
  Runes: "Runes",
  Ritual: "Présages",
  Expedition: "Expédition",
  Delirium: "Délire",
  Breach: "Brèche",
  Verisium: "Vérisium",
  UniqueWeapons: "Armes uniques",
  UniqueArmours: "Armures uniques",
  UniqueAccessories: "Bijoux uniques",
  UniqueFlasks: "Flacons uniques",
  UniqueCharms: "Charmes uniques",
  UniqueJewels: "Joyaux uniques",
  UniqueTablets: "Tablettes uniques",
  UniqueSanctumRelics: "Reliques uniques",
  PrecursorTablets: "Tablettes de précurseur",
  // categories poe.ninja may add later
  Omens: "Présages",
  SoulCores: "Noyaux d'âme",
  Catalysts: "Catalyseurs",
  Waystones: "Pierres de passage",
  Maps: "Cartes",
  Tablets: "Tablettes",
  Talismans: "Talismans",
  Splinters: "Éclats",
  Distilled: "Émotions distillées",
  DistilledEmotions: "Émotions distillées",
  Gems: "Gemmes",
  SkillGems: "Gemmes de compétence",
  SupportGems: "Gemmes de soutien",
  SpiritGems: "Gemmes d'esprit",
  Jewels: "Joyaux",
  Charms: "Charmes",
  Relics: "Reliques",
  Keys: "Clés",
  Artifacts: "Artéfacts",
  Logbooks: "Journaux d'expédition",
  Sanctum: "Sanctum",
  Incursion: "Incursion",
  Delve: "Exploration",
  Heist: "Casse",
  UniqueMaps: "Cartes uniques",
  UniqueRelics: "Reliques uniques",
  UniqueWaystones: "Pierres de passage uniques",
};

// English names, as on poe.ninja (other types: "UniqueWeapons" -> "Unique Weapons")
const CATEGORY_LABELS_EN: Record<string, string> = {
  Ultimatum: "Soul Cores",
  Ritual: "Omens",
  UncutGems: "Uncut Gems",
  LineageSupportGems: "Lineage Gems",
  UniqueSanctumRelics: "Unique Relics",
};

// Word by word fallback for a category nobody has named yet
// ("UniqueBelts" -> "Ceintures uniques", "SoulEchoes" -> "Soul Echoes")
const CATEGORY_WORDS: Record<string, string> = {
  Weapons: "Armes",
  Armours: "Armures",
  Accessories: "Bijoux",
  Belts: "Ceintures",
  Rings: "Anneaux",
  Amulets: "Amulettes",
  Flasks: "Flacons",
  Charms: "Charmes",
  Jewels: "Joyaux",
  Gems: "Gemmes",
  Runes: "Runes",
  Tablets: "Tablettes",
  Relics: "Reliques",
  Maps: "Cartes",
  Waystones: "Pierres de passage",
  Fragments: "Fragments",
  Splinters: "Éclats",
  Essences: "Essences",
  Omens: "Présages",
  Catalysts: "Catalyseurs",
  Idols: "Idoles",
  Keys: "Clés",
  Currency: "Objets monétaires",
  Shields: "Boucliers",
  Quivers: "Carquois",
  Foci: "Focalisateurs",
};

function autoCategoryLabel(type: string) {
  const words = type.match(/[A-Z][a-z]*|[0-9]+/g) ?? [type];
  const unique = words[0] === "Unique" && words.length > 1;
  const rest = (unique ? words.slice(1) : words).join("");
  const known = CATEGORY_LABELS[rest] ?? CATEGORY_WORDS[rest];
  if (known) return unique ? `${known} uniques` : known;
  return words.join(" ");
}

// Category icons, as shown in the poe.ninja economy sidebar
const POECDN = "https://web.poecdn.com/gen/image/";
const CATEGORY_ICONS: Record<string, string> = {
  Currency:
    POECDN +
    "WzI1LDE0LHsiZiI6IjJESXRlbXMvQ3VycmVuY3kvQ3VycmVuY3lNb2RWYWx1ZXMiLCJzY2FsZSI6MSwicmVhbG0iOiJwb2UyIn1d/2986e220b3/CurrencyModValues.png",
  Fragments:
    POECDN +
    "WzI1LDE0LHsiZiI6IjJESXRlbXMvQ3VycmVuY3kvQnJlYWNoL0JyZWFjaHN0b25lIiwic2NhbGUiOjEsInJlYWxtIjoicG9lMiJ9XQ/d60587d724/Breachstone.png",
  Abyss:
    POECDN +
    "WzI1LDE0LHsiZiI6IjJESXRlbXMvQ3VycmVuY3kvQWJ5c3NhbEV5ZVNvY2tldGFibGVzL1RlY3JvZHNHYXplIiwic2NhbGUiOjEsInJlYWxtIjoicG9lMiJ9XQ/ef2a9355b4/TecrodsGaze.png",
  UncutGems:
    POECDN +
    "WzI1LDE0LHsiZiI6IjJESXRlbXMvR2Vtcy9VbmN1dFN1cHBvcnRHZW0iLCJzY2FsZSI6MSwicmVhbG0iOiJwb2UyIn1d/d1ffe1c951/UncutSupportGem.png",
  LineageSupportGems:
    POECDN +
    "WzI1LDE0LHsiZiI6IjJESXRlbXMvR2Vtcy9OZXcvTmV3U3VwcG9ydC9MaW5lYWdlL1dpbGRzaGFyZHMiLCJzY2FsZSI6MSwicmVhbG0iOiJwb2UyIn1d/6d700adf17/Wildshards.png",
  Essences:
    POECDN +
    "WzI1LDE0LHsiZiI6IjJESXRlbXMvQ3VycmVuY3kvRXNzZW5jZS9HcmVhdGVyQXR0cmlidXRlRXNzZW5jZSIsInNjYWxlIjoxLCJyZWFsbSI6InBvZTIifV0/8a8cb823af/GreaterAttributeEssence.png",
  Ultimatum:
    POECDN +
    "WzI1LDE0LHsiZiI6IjJESXRlbXMvQ3VycmVuY3kvU291bENvcmVzL0dyZWF0ZXJTb3VsQ29yZU1hbmEiLCJzY2FsZSI6MSwicmVhbG0iOiJwb2UyIn1d/1437190de2/GreaterSoulCoreMana.png",
  Idols:
    POECDN +
    "WzI1LDE0LHsiZiI6IjJESXRlbXMvQ3VycmVuY3kvVG9ybWVudGVkU3Bpcml0U29ja2V0YWJsZXMvQXptZXJpU29ja2V0YWJsZU1vbmtleVNwZWNpYWwiLCJzY2FsZSI6MSwicmVhbG0iOiJwb2UyIn1d/8ffc9986a0/AzmeriSocketableMonkeySpecial.png",
  Runes:
    POECDN +
    "WzI1LDE0LHsiZiI6IjJESXRlbXMvQ3VycmVuY3kvUnVuZXMvTGlnaHRuaW5nUnVuZSIsInNjYWxlIjoxLCJyZWFsbSI6InBvZTIifV0/98319b3998/LightningRune.png",
  Ritual:
    POECDN +
    "WzI1LDE0LHsiZiI6IjJESXRlbXMvQ3VycmVuY3kvT21lbnMvVm9vZG9vT21lbnMzUmVkIiwic2NhbGUiOjEsInJlYWxtIjoicG9lMiJ9XQ/9cfdcc9e1a/VoodooOmens3Red.png",
  Expedition:
    POECDN +
    "WzI1LDE0LHsiZiI6IjJESXRlbXMvQ3VycmVuY3kvRXhwZWRpdGlvbi9CYXJ0ZXJSZWZyZXNoQ3VycmVuY3kiLCJzY2FsZSI6MSwicmVhbG0iOiJwb2UyIn1d/8a4fe1f468/BarterRefreshCurrency.png",
  Delirium:
    POECDN +
    "WzI1LDE0LHsiZiI6IjJESXRlbXMvQ3VycmVuY3kvRGlzdGlsbGVkRW1vdGlvbnMvRGlzdGlsbGVkUGFyYW5vaWEiLCJzY2FsZSI6MSwicmVhbG0iOiJwb2UyIn1d/279e807e8f/DistilledParanoia.png",
  Breach:
    POECDN +
    "WzI1LDE0LHsiZiI6IjJESXRlbXMvQ3VycmVuY3kvQnJlYWNoL0JyZWFjaENhdGFseXN0TWFuYSIsInNjYWxlIjoxLCJyZWFsbSI6InBvZTIifV0/61d3a7a832/BreachCatalystMana.png",
  Verisium:
    POECDN +
    "WzI1LDE0LHsiZiI6IjJESXRlbXMvQ3VycmVuY3kvRXhwZWRpdGlvbjIvUmVmaW5lZFZlcmlzaXVtIiwic2NhbGUiOjEsInJlYWxtIjoicG9lMiJ9XQ/35616acb9f/RefinedVerisium.png",
  UniqueWeapons:
    POECDN +
    "WzI1LDE0LHsiZiI6IjJESXRlbXMvV2VhcG9ucy9PbmVIYW5kV2VhcG9ucy9PbmVIYW5kTWFjZXMvVW5pcXVlcy9Nam9sbmVyIiwidyI6MiwiaCI6Mywic2NhbGUiOjEsInJlYWxtIjoicG9lMiJ9XQ/9216de28a2/Mjolner.png",
  UniqueArmours:
    POECDN +
    "WzI1LDE0LHsiZiI6IjJESXRlbXMvQXJtb3Vycy9HbG92ZXMvVW5pcXVlcy9NYWxpZ2Fyb3NWaXJ0dW9zaXR5IiwidyI6MiwiaCI6Miwic2NhbGUiOjEsInJlYWxtIjoicG9lMiJ9XQ/08f6808733/MaligarosVirtuosity.png",
  UniqueAccessories:
    POECDN +
    "WzI1LDE0LHsiZiI6IjJESXRlbXMvQmVsdHMvVW5pcXVlcy9IZWFkaHVudGVyIiwidyI6MiwiaCI6MSwic2NhbGUiOjEsInJlYWxtIjoicG9lMiJ9XQ/24accb4eec/Headhunter.png",
  UniqueFlasks:
    POECDN +
    "WzksMTQseyJmIjoiMkRJdGVtcy9GbGFza3MvVW5pcXVlcy9MYXZpYW5nYXNTcGlyaXQiLCJ3IjoxLCJoIjoyLCJzY2FsZSI6MSwicmVhbG0iOiJwb2UyIiwibGV2ZWwiOjF9XQ/ef79cd6b0d/LaviangasSpirit.png",
  UniqueCharms:
    POECDN +
    "WzI1LDE0LHsiZiI6IjJESXRlbXMvQ2hhcm1zL1VuaXF1ZXMvUnVieVVuaXF1ZUNoYXJtIiwidyI6MSwiaCI6MSwic2NhbGUiOjEsInJlYWxtIjoicG9lMiJ9XQ/f88d02b00c/RubyUniqueCharm.png",
  UniqueJewels:
    POECDN +
    "WzI1LDE0LHsiZiI6IjJESXRlbXMvSmV3ZWxzL1VuaXF1ZXMvR3JhbmRTcGVjdHJ1bV9SdWJ5IiwidyI6MSwiaCI6MSwic2NhbGUiOjEsInJlYWxtIjoicG9lMiJ9XQ/8d964b3e88/GrandSpectrum_Ruby.png",
  UniqueSanctumRelics:
    POECDN +
    "WzI1LDE0LHsiZiI6IjJESXRlbXMvUmVsaWNzL1JlbGljVW5pcXVlMXgzIiwidyI6MSwiaCI6Mywic2NhbGUiOjEsInJlYWxtIjoicG9lMiJ9XQ/9a0c871b8b/RelicUnique1x3.png",
  UniqueTablets:
    POECDN +
    "WzI1LDE0LHsiZiI6IjJESXRlbXMvQ3VycmVuY3kvUHJlY3Vyc29yVGFibGV0cy9QcmVjdXJzb3JUYWJsZXRBYnlzc1VuaXF1ZTEiLCJ3IjoxLCJoIjoxLCJzY2FsZSI6MSwicmVhbG0iOiJwb2UyIn1d/a5c2d8a638/PrecursorTabletAbyssUnique1.png",
  PrecursorTablets:
    POECDN +
    "WzI1LDE0LHsiZiI6IjJESXRlbXMvQ3VycmVuY3kvUHJlY3Vyc29yVGFibGV0cy9QcmVjdXJzb3JUYWJsZXRBYnlzc1VuaXF1ZTEiLCJ3IjoxLCJoIjoxLCJzY2FsZSI6MSwicmVhbG0iOiJwb2UyIn1d/a5c2d8a638/PrecursorTabletAbyssUnique1.png",
};

const CURRENCY_ICONS: Record<string, string> = {
  exalted: "/images/exa.png",
  chaos: "/images/chaos.png",
  div: "/images/divine.png",
};

const props = defineProps<{ visible: boolean }>();

// Atziri Exchange: page opened on another address than usual (port busy)
const wrongAddress = onWrongAddress();

// Atziri Exchange: "Note" page of the Setup farm card being read
const farmNoteId = computed(() =>
  openNoteCardId.value == null
    ? null
    : (farmNoteOf(openNoteCardId.value)?.id ?? null),
);
const farmNoteTitle = computed(
  () => setups.value.find((c) => c.id === openNoteCardId.value)?.title ?? "",
);

const ninja = usePoeninja();
const leagues = useLeagues();
const wm = inject<WidgetManager>("wm")!;

// shared with the tabs: timers and refreshes stop while the page is closed
watch(
  () => props.visible,
  (visible) => {
    hubVisible.value = visible;
  },
  { immediate: true },
);

// Web tabs are full web pages: each one is loaded only once its tab has been
// opened (five sites running from the start cost over 1 GB of memory)
const openedTabs = shallowRef(new Set<string>());
watch(
  [hubTab, () => props.visible],
  ([tab, visible]) => {
    if (!visible || openedTabs.value.has(tab)) return;
    if (WEB_TABS.some((t) => t.id === tab)) {
      openedTabs.value = new Set([...openedTabs.value, tab]);
    }
  },
  { immediate: true },
);

// when the page opens, refresh what may have gone stale while it was closed
watch(
  () => props.visible,
  (visible) => {
    if (!visible) return;
    ninja.queuePricesFetch();
    if (selectedType.value === FAV_TYPE) fetchFavorites();
    else fetchLive(selectedType.value);
  },
);

// Atziri Exchange: Regex FR (Atziri Regex page) loaded the first time it is
// opened, then kept so the picked mods stay
const regexOpened = shallowRef(false);
watch(
  [hubTab, () => props.visible],
  ([tab, visible]) => {
    if (visible && tab === "regex") regexOpened.value = true;
  },
  { immediate: true },
);

// Atziri Exchange: Abyss tab hidden until it is finished (true = shown)
const SHOW_ABYSS_TAB = false;

// ---- tabs, in the order chosen by the player ----
type HubTabEntry = { id: HubTab; icon: string; label: string };
const allTabs = computed<HubTabEntry[]>(() => {
  const web = (id: string) => {
    const t = WEB_TABS.find((w) => w.id === id)!;
    return { id: t.id, icon: t.icon, label: t.label } as HubTabEntry;
  };
  return [
    { id: "market", icon: "fa-coins", label: "Economy" },
    web("poedb"),
    web("craft"),
    web("trade"),
    { ...web("regexeng"), label: "Regex" },
    { id: "farm", icon: "fa-map", label: "Farm" },
    { ...web("lootfilter"), label: tr("Filtre", "Filter") },
    web("ninja"),
    ...(SHOW_ABYSS_TAB
      ? [
          {
            id: "well",
            icon: "fa-skull",
            label: tr("Abysse", "Abyss"),
          } as HubTabEntry,
        ]
      : []),
  ];
});
// Atziri Exchange: the Abyss tab (Well of Souls / Rune Rewards) is not finished yet.
// Set SHOW_ABYSS_TAB to true to bring it back; its code is untouched.
watch(
  hubTab,
  (tab) => {
    if (!SHOW_ABYSS_TAB && (tab === "well" || tab === "runes"))
      hubTab.value = "market";
  },
  { immediate: true },
);
const TAB_ORDER_KEY = "atziri-tab-order";
function loadTabOrder(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(TAB_ORDER_KEY) ?? "[]");
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}
const tabOrder = shallowRef<string[]>(loadTabOrder());
window.addEventListener("storage", (e) => {
  if (e.key === TAB_ORDER_KEY) tabOrder.value = loadTabOrder();
});
const orderedTabs = computed(() => {
  const rank = (id: string) => {
    const i = tabOrder.value.indexOf(id);
    return i === -1 ? 1000 + allTabs.value.findIndex((t) => t.id === id) : i;
  };
  return [...allTabs.value].sort((a, b) => rank(a.id) - rank(b.id));
});
const tabDrop = shallowRef<string | null>(null);
let tabDragged: string | null = null;
function onTabDragStart(id: string, e: DragEvent) {
  tabDragged = id;
  e.dataTransfer?.setData("text/plain", id);
}
function onTabDrop(target: string) {
  tabDrop.value = null;
  const from = tabDragged;
  tabDragged = null;
  if (!from || from === target) return;
  const ids = orderedTabs.value
    .map((t) => t.id as string)
    .filter((id) => id !== from);
  ids.splice(ids.indexOf(target), 0, from);
  tabOrder.value = ids;
  try {
    localStorage.setItem(TAB_ORDER_KEY, JSON.stringify(ids));
  } catch {
    // storage unavailable
  }
}

const FAV_TYPE = "__favorites";

// Settings page: opens the settings widget inside the Atziri frame
function openSettings() {
  const settings = AppConfig().widgets.find((w) => w.wmType === "settings");
  if (settings) wm.show(settings.wmId);
}

// --- Own window (second screen): opened / closed by the main process ---
const isHubWindow = isDetachedHub();
async function toggleDetach() {
  try {
    await fetch(isHubWindow ? "/atziri-hub/attach" : "/atziri-hub/detach", {
      method: "POST",
    });
  } catch {
    return; // dev mode: no main-process routes
  }
  if (!isHubWindow) {
    // the page now lives in its own window: give the game the focus back
    Host.sendEvent({ name: "OVERLAY->MAIN::focus-game", payload: undefined });
  }
}

const selectedType = shallowRef("Currency");
const search = shallowRef("");
const sortBy = shallowRef<"price" | "volume" | "change">("price");
const sortDesc = shallowRef(true);

// --- Live data straight from poe.ninja (exchange categories) ---
interface LiveCategory {
  lines: Array<MarketLine & { icon?: string }>;
  chaosPerDivine?: number;
  exaltedPerDivine?: number;
  at: number;
}
const LIVE_REFRESH_MS = 5 * 60 * 1000;
const live = shallowRef(new Map<string, LiveCategory>());
const liveLoading = shallowRef(false);

async function fetchLive(
  type: string,
  force = false,
  silent = false,
  noCache = false,
) {
  const league = leagues.selectedId.value;
  const cat = categories.value.find((c) => c.type === type);
  if (!league || !cat || !cat.cx) return;
  const cached = live.value.get(`${league}|${type}`);
  if (!force && cached && Date.now() - cached.at < 60 * 1000) return;

  if (!silent) liveLoading.value = true;
  try {
    // the category's name, then the names poe.ninja renamed it to
    for (const apiType of [type, ...(LIVE_TYPE_ALIASES[type] ?? [])]) {
      const entry = await fetchLiveType(league, apiType, noCache);
      if (entry === "failed") return;
      if (entry && entry.lines.length) {
        const next = new Map(live.value);
        next.set(`${league}|${type}`, entry);
        live.value = next;
        return;
      }
    }
    // nothing live: keep showing the regular price list of the category
  } catch (e) {
    console.warn("poe.ninja live prices failed", e);
  } finally {
    if (!silent) liveLoading.value = false;
  }
}

// categories poe.ninja renamed (the list of categories may still use the
// old name: "Ultimatum" is now "SoulCores")
const LIVE_TYPE_ALIASES: Record<string, string[]> = {
  Ultimatum: ["SoulCores"],
  Ritual: ["Omens"],
  Delirium: ["Distilled", "DistilledEmotions"],
};

async function fetchLiveType(
  league: string,
  type: string,
  noCache = false,
): Promise<LiveCategory | "failed"> {
  const query = `league=${encodeURIComponent(league).replace(/%20/g, "+")}&type=${encodeURIComponent(type)}`;
  const res = await Host.proxy(
    `poe.ninja/poe2/api/economy/exchange/current/overview?${query}`,
    noCache ? { cache: "no-store" } : undefined,
  );
  if (!res.ok) return "failed";
  const data = (await res.json()) as NinjaExchangeData;
  // prices in Divine Orbs, whatever currency poe.ninja quotes them in
  const r = ninjaExchangeRates(data);
  const div = r.divPerPrimary ?? (data.core?.primary === "exalted" ? 0 : 1);
  if (!div) return "failed";
  const items = new Map((data.items ?? []).map((i) => [i.id, i]));
  const lines = (data.lines ?? []).flatMap((line) => {
    const item = items.get(line.id);
    if (!item) return [];
    return [
      {
        name: item.name,
        primaryValue: item.id === "divine" ? 1 : line.primaryValue * div,
        volumePrimaryValue:
          line.volumePrimaryValue != null
            ? line.volumePrimaryValue * div
            : undefined,
        detailsId: item.detailsId,
        sparkline: line.sparkline ?? { totalChange: 0, data: [] },
        icon: ninjaIconUrl(item.image),
      },
    ];
  });
  return {
    lines,
    chaosPerDivine: r.chaosPerDivine,
    exaltedPerDivine: r.exaltedPerDivine,
    at: Date.now(),
  };
}

// --- New Atziri Exchange version (checked by the main process) ---
const atziriUpdate = shallowRef<{ build: number; url: string } | null>(null);
// "✕" on the notice: hidden until an even newer version is published
const UPDATE_DISMISS_KEY = "atziri-update-dismissed";
const updateDismissed = shallowRef(
  Number(localStorage.getItem(UPDATE_DISMISS_KEY) ?? 0) || 0,
);
function dismissUpdate() {
  if (!atziriUpdate.value) return;
  updateDismissed.value = atziriUpdate.value.build;
  try {
    localStorage.setItem(UPDATE_DISMISS_KEY, String(atziriUpdate.value.build));
  } catch {
    // storage unavailable
  }
}
async function loadAtziriUpdate() {
  try {
    const s = await (await fetch("/atziri-data/status")).json();
    const u = s?.atziriUpdate;
    atziriUpdate.value =
      u && typeof u.url === "string" && u.url.startsWith("https://github.com/")
        ? u
        : null;
  } catch {
    // dev mode: no main-process routes
  }
}
watch(
  () => props.visible,
  (v) => {
    if (v) loadAtziriUpdate();
  },
  { immediate: true },
);

// ---- sliding underline under the open tab ----
const tabsNav = shallowRef<HTMLElement | null>(null);
const tabInd = shallowRef<Record<string, string>>({
  width: "0px",
  opacity: "0",
});
function placeTabInd() {
  const sel = tabsNav.value?.querySelector<HTMLElement>(
    'button[aria-selected="true"]',
  );
  if (!sel || !sel.offsetWidth) return;
  tabInd.value = {
    width: `${sel.offsetWidth}px`,
    transform: `translateX(${sel.offsetLeft}px)`,
    opacity: "1",
  };
}
watch(
  [
    hubTab,
    () => orderedTabs.value.map((t) => t.id).join(),
    () => props.visible,
  ],
  () => nextTick(placeTabInd),
);
let tabsResize: ResizeObserver | undefined;
onMounted(() => {
  nextTick(placeTabInd);
  // fonts load late and the window can be resized: keep the line under the tab
  document.fonts?.ready.then(placeTabInd);
  if (tabsNav.value) {
    tabsResize = new ResizeObserver(() => placeTabInd());
    tabsResize.observe(tabsNav.value);
  }
});
onUnmounted(() => tabsResize?.disconnect());

let refreshTimer: ReturnType<typeof setInterval> | undefined;
onMounted(() => {
  ninja.queuePricesFetch();
  fetchLive(selectedType.value);
  let closedTicks = 0;
  refreshTimer = setInterval(() => {
    // page closed: only the favorites, every 10 min (price alert banner)
    if (!props.visible) {
      closedTicks++;
      if (closedTicks % 2) return;
      for (const type of new Set(favorites.value.map((f) => f.type))) {
        fetchLive(type, true, true);
      }
      return;
    }
    closedTicks = 0;
    fetchLive(selectedType.value, true);
    for (const type of new Set(favorites.value.map((f) => f.type))) {
      if (type !== selectedType.value) fetchLive(type, true);
    }
  }, LIVE_REFRESH_MS);
});
onUnmounted(() => {
  if (refreshTimer) clearInterval(refreshTimer);
});

const categories = computed<readonly MarketCategory[]>(
  () => ninja.marketOverviews.value as readonly MarketCategory[],
);

watch(
  categories,
  (cats) => {
    if (
      cats.length &&
      selectedType.value !== FAV_TYPE &&
      !cats.some((c) => c.type === selectedType.value)
    ) {
      selectedType.value = cats[0].type;
    }
    fetchLive(selectedType.value);
    // new categories: load them quietly once, to borrow an item icon
    for (const cat of cats) {
      if (
        cat.cx &&
        !CATEGORY_ICONS[cat.type] &&
        cat.type !== selectedType.value
      ) {
        fetchLive(cat.type, false, true);
      }
    }
  },
  { immediate: true },
);
watch(selectedType, (type) => fetchLive(type));
watch(
  () => leagues.selectedId.value,
  () => fetchLive(selectedType.value, true),
);

const liveEntry = computed(() =>
  live.value.get(`${leagues.selectedId.value}|${selectedType.value}`),
);
const isLive = computed(() => liveEntry.value != null);

const loading = computed(() => ninja.initialLoading() || liveLoading.value);
const leagueName = computed(() => leagues.selectedId.value ?? "");
const updatedAtText = computed(() => {
  const t = liveEntry.value?.at ?? ninja.marketUpdatedAt.value;
  if (!t) return "";
  return new Date(t).toLocaleString(dateLocale(), {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
});

// --- Category order, changed by drag and drop, remembered on this PC ---
const ORDER_KEY = "atziri-category-order";
function loadOrder(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(ORDER_KEY) ?? "null");
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}
const categoryOrder = shallowRef<string[]>(loadOrder());
const dropTarget = shallowRef<string | null>(null);
let dragged: string | null = null;

const orderedCategories = computed(() => {
  const pos = (t: string) => {
    const i = categoryOrder.value.indexOf(t);
    return i === -1 ? 1000 : i;
  };
  return [...categories.value].sort((a, b) => pos(a.type) - pos(b.type));
});

function onDragStart(type: string, e: DragEvent) {
  dragged = type;
  e.dataTransfer?.setData("text/plain", type);
  if (e.dataTransfer) e.dataTransfer.effectAllowed = "move";
}

function onDrop(target: string) {
  dropTarget.value = null;
  if (!dragged || dragged === target) return;
  const order = orderedCategories.value.map((c) => c.type);
  const from = order.indexOf(dragged);
  order.splice(from, 1);
  order.splice(
    order.indexOf(target) + (from <= order.indexOf(target) ? 1 : 0),
    0,
    dragged,
  );
  categoryOrder.value = order;
  try {
    localStorage.setItem(ORDER_KEY, JSON.stringify(order));
  } catch {
    // ignore unavailable storage
  }
  dragged = null;
}

// --- Unique items: open their trade search in the Trade tab ---
// categories whose lines are a base + rarity ("Temple Tablet", "Rare")
const BASE_RARITY_TYPES = ["PrecursorTablets"];
const RARITY_FILTER: Record<string, string> = {
  Normal: "normal",
  Magic: "magic",
  Rare: "rare",
};

function hasTradeLink(row: Row) {
  return row.ns === "UNIQUE" || BASE_RARITY_TYPES.includes(row.type);
}

function openUniqueOnTrade(row: Row) {
  if (BASE_RARITY_TYPES.includes(row.type)) {
    openBaseOnTrade(row);
    return;
  }
  if (row.ns !== "UNIQUE") return;
  const league = leagues.selectedId.value;
  if (!league) return;
  const site = poeWebApi() ?? "www.pathofexile.com";
  const useEn = site === "www.pathofexile.com";
  const unique = ITEM_BY_REF("UNIQUE", row.refName)?.[0];
  const base = row.variant ? ITEM_BY_REF("ITEM", row.variant)?.[0] : undefined;
  const query: Record<string, unknown> = {
    // "securable" = Achat instantané on the trade site
    status: { option: "securable" },
    name: useEn ? row.refName : (unique?.name ?? row.refName),
  };
  if (row.variant)
    query.type = useEn ? row.variant : (base?.name ?? row.variant);
  // "Exalted or Divine" price filter, like the Ctrl + D searches
  query.filters = {
    trade_filters: { filters: { price: { option: "exalted_divine" } } },
  };
  const q = encodeURIComponent(JSON.stringify({ query }));
  openInHub(
    `https://${site}/trade2/search/poe2/${encodeURIComponent(league)}?q=${q}`,
    "trade",
  );
}

// --- Precursor tablets: trade search for the base with that rarity ---
function openBaseOnTrade(row: Row) {
  const league = leagues.selectedId.value;
  if (!league) return;
  const site = poeWebApi() ?? "www.pathofexile.com";
  const useEn = site === "www.pathofexile.com";
  const base = ITEM_BY_REF("ITEM", row.refName)?.[0];
  const filters: Record<string, unknown> = {
    trade_filters: { filters: { price: { option: "exalted_divine" } } },
  };
  const rarity = row.variant ? RARITY_FILTER[row.variant] : undefined;
  if (rarity) {
    filters.type_filters = { filters: { rarity: { option: rarity } } };
  }
  const query = {
    status: { option: "securable" },
    type: useEn ? row.refName : (base?.name ?? row.refName),
    filters,
  };
  const q = encodeURIComponent(JSON.stringify({ query }));
  openInHub(
    `https://${site}/trade2/search/poe2/${encodeURIComponent(league)}?q=${q}`,
    "trade",
  );
}

function categoryLabel(type: string) {
  if (type === FAV_TYPE) return tr("Favoris", "Favorites");
  if (!isFrench()) {
    return (
      CATEGORY_LABELS_EN[type] ??
      (type.match(/[A-Z][a-z]*|[0-9]+/g) ?? [type]).join(" ")
    );
  }
  return CATEGORY_LABELS[type] ?? autoCategoryLabel(type);
}

// Known icon, or else the icon of the category's first item (new categories)
function categoryIcon(type: string): string | undefined {
  if (CATEGORY_ICONS[type]) return CATEGORY_ICONS[type];
  const entry = live.value.get(`${leagues.selectedId.value}|${type}`);
  return entry?.lines.find((l) => l.icon)?.icon;
}

function setSort(key: "price" | "volume" | "change") {
  if (sortBy.value === key) {
    sortDesc.value = !sortDesc.value;
  } else {
    sortBy.value = key;
    sortDesc.value = true;
  }
}

function sortMark(key: string) {
  if (sortBy.value !== key) return "";
  return sortDesc.value ? " ▼" : " ▲";
}

function sparkPoints(data: Array<number | null>): string {
  const values = data.filter((v): v is number => v != null);
  if (!values.length) return "";
  const min = Math.min(...values, 0);
  const max = Math.max(...values, 0);
  const span = max - min || 1;
  const step = data.length > 1 ? 100 / (data.length - 1) : 100;
  const pts: string[] = [];
  data.forEach((v, i) => {
    if (v == null) return;
    const x = i * step;
    const y = 22 - ((v - min) / span) * 20;
    pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
  });
  return pts.join(" ");
}

// Atziri Exchange: the newest live entry of the current league that carries
// exchange rates (the rates of another league are never reused)
const ratesEntry = computed<LiveCategory | undefined>(() => {
  const prefix = `${leagues.selectedId.value}|`;
  let best: LiveCategory | undefined;
  for (const [key, entry] of live.value) {
    if (!key.startsWith(prefix)) continue;
    if (!entry.chaosPerDivine && !entry.exaltedPerDivine) continue;
    if (!best || entry.at > best.at) best = entry;
  }
  return best;
});

// Chaos per Divine, from live data or the background price snapshot
const chaosPerDivine = computed<number | undefined>(() => {
  if (ratesEntry.value?.chaosPerDivine) return ratesEntry.value.chaosPerDivine;
  const cur = ninja.xchgRateCurrency.value;
  if (cur?.id === "chaos" && ninja.xchgRate.value) return ninja.xchgRate.value;
  return ninja.divineRates.value?.chaos || undefined;
});

// Exalted per Divine, from live data or the background price snapshot
const exaltedPerDivine = computed<number | undefined>(() => {
  if (ratesEntry.value?.exaltedPerDivine)
    return ratesEntry.value.exaltedPerDivine;
  const cur = ninja.xchgRateCurrency.value;
  if (cur?.id === "exalted" && ninja.xchgRate.value)
    return ninja.xchgRate.value;
  return ninja.divineRates.value?.exalted || undefined;
});

/**
 * Left: Divine Orbs, only when worth at least 1 Divine.
 * Right: Chaos Orbs, or Exalted Orbs when worth less than 1 Chaos.
 */
function formatPrice(divines: number) {
  const chaosRate = chaosPerDivine.value;
  const exaRate = exaltedPerDivine.value;
  const divText = divines >= 1 ? displayRounding(divines, false, true) : "";
  const chaos = chaosRate ? divines * chaosRate : undefined;

  if (chaos != null && chaos < 1 && exaRate) {
    return {
      divText,
      chaosText: displayRounding(divines * exaRate, true, true),
      chaosIcon: CURRENCY_ICONS.exalted,
    };
  }
  return {
    divText,
    chaosText: chaos != null ? displayRounding(chaos, true, true) : "—",
    chaosIcon: CURRENCY_ICONS.chaos,
  };
}

// share the rates with the converter and the history tab
watch(
  [chaosPerDivine, exaltedPerDivine, () => ratesEntry.value?.at],
  ([c, e, at]) => setRates(c, e, at ?? ninja.marketUpdatedAt.value),
  { immediate: true },
);

// Atziri Exchange: a price check can ask for fresh rates even while this page
// is closed (one quiet request, only when the rates are old or missing)
registerRatesRefresher(() => {
  const cat =
    categories.value.find((c) => c.type === selectedType.value && c.cx) ??
    categories.value.find((c) => c.cx);
  if (cat) fetchLive(cat.type, true, true);
});

type RowLine = MarketLine & { icon?: string };

/** Lines of a category: live poe.ninja data when loaded, else the snapshot */
function linesFor(type: string): readonly RowLine[] {
  const liveLines = live.value.get(
    `${leagues.selectedId.value}|${type}`,
  )?.lines;
  if (liveLines?.length) return liveLines;
  return (categories.value.find((c) => c.type === type)?.lines ??
    []) as readonly RowLine[];
}

function findFavLine(fav: Favorite) {
  return linesFor(fav.type).find(
    (l) => l.name === fav.name && (l.variant ?? "") === (fav.variant ?? ""),
  );
}

// items whose icon is missing from the item lists ("%NOT_FOUND%")
const ICON_OVERRIDES: Record<string, string> = {
  "Expedition Tablet":
    "https://cdn.poe2db.tw/image/Art/2DItems/Currency/PrecursorTablets/PrecursorTabletExpedition.webp",
};

function rowIcon(listIcon: string | undefined, line: RowLine) {
  if (listIcon && listIcon.startsWith("http")) return listIcon;
  return line.icon ?? ICON_OVERRIDES[line.name];
}

function buildRow(cat: MarketCategory, line: RowLine) {
  const base = ITEM_BY_REF(cat.ns as "ITEM", line.name)?.[0];
  const name = base?.name ?? line.name;
  const volume = line.volumePrimaryValue ?? 0;
  const fav = favorites.value.find(
    (f) =>
      favKey(f) ===
      favKey({ type: cat.type, name: line.name, variant: line.variant }),
  );
  const sinceFav = fav ? changeSince(fav, line.primaryValue) : 0;
  return {
    favFrom: fav ? priceText(fav.refPrice) : "",
    favTo: fav ? priceText(line.primaryValue) : "",
    favThreshold: fav ? thresholdOf(fav) : 0,
    favOwnThreshold: fav?.threshold,
    favDir: (fav?.dir ?? "both") as AlertDir,
    key: `${cat.type}:${line.detailsId}:${line.variant ?? ""}`,
    type: cat.type,
    ns: cat.ns,
    refName: line.name,
    variant: line.variant,
    name: line.variant
      ? `${name} (${ITEM_BY_REF("ITEM", line.variant)?.[0]?.name ?? line.variant})`
      : name,
    icon: rowIcon(base?.icon, line),
    value: line.primaryValue,
    ...formatPrice(line.primaryValue),
    volume,
    volumeText: volume ? displayRounding(volume, false, true) : "—",
    change: line.sparkline?.totalChange ?? 0,
    sparkPoints: sparkPoints(line.sparkline?.data ?? []),
    isFav: Boolean(fav),
    sinceFav,
    alert: fav ? alertSign(fav, line.primaryValue) !== 0 : false,
  };
}

/** Short price text: "1,2 div", else Chaos or Exalted Orbs */
function priceText(divines: number) {
  const f = formatPrice(divines);
  if (f.divText) return `${f.divText} div`;
  return `${f.chaosText} ${f.chaosIcon === CURRENCY_ICONS.exalted ? "ex" : "c"}`;
}

// --- own threshold / direction of a favorite (right click on its star) ---
const favEdit = ref<{
  key: string;
  name: string;
  from: string;
  added: string;
  threshold: number | "" | null;
  dir: AlertDir;
  x: number;
  y: number;
  price: number;
} | null>(null);

function openFavEdit(row: Row, e: MouseEvent) {
  if (!row.isFav) return;
  const fav = favorites.value.find(
    (f) =>
      favKey(f) ===
      favKey({ type: row.type, name: row.refName, variant: row.variant }),
  );
  if (!fav) return;
  favEdit.value = {
    key: favKey(fav),
    name: row.name,
    from: row.favFrom,
    added: new Date(fav.addedAt).toLocaleDateString(dateLocale(), {
      day: "numeric",
      month: "short",
    }),
    threshold: fav.threshold ?? "",
    dir: fav.dir ?? "both",
    x: Math.min(e.clientX, window.innerWidth - 360),
    y: Math.min(e.clientY, window.innerHeight - 220),
    price: row.value,
  };
}

function saveFavEdit() {
  const ed = favEdit.value;
  if (!ed) return;
  const t = Number(ed.threshold);
  setFavoriteOptions(ed.key, {
    threshold: ed.threshold === "" || ed.threshold == null || !t ? null : t,
    dir: ed.dir,
  });
  favEdit.value = null;
}

function resetFavEdit() {
  const ed = favEdit.value;
  if (!ed) return;
  acknowledgeAlert(ed.key, ed.price);
  favEdit.value = null;
}

type Row = ReturnType<typeof buildRow>;

function toggleFav(row: Row) {
  toggleFavorite({
    type: row.type,
    ns: row.ns,
    name: row.refName,
    variant: row.variant,
    refPrice: row.value,
  });
}

function ackAlert(row: Row) {
  acknowledgeAlert(
    favKey({ type: row.type, name: row.refName, variant: row.variant }),
    row.value,
  );
}

/** Number of favorites whose price moved past the alert threshold */
const alertCount = computed(
  () =>
    favorites.value.filter((f) => {
      const line = findFavLine(f);
      return line && alertSign(f, line.primaryValue) !== 0;
    }).length,
);

// "Actualiser" button: reload everything from poe.ninja, skipping the caches
const refreshing = shallowRef(false);
async function refreshMarket() {
  if (refreshing.value) return;
  refreshing.value = true;
  try {
    await ninja.refreshPrices();
    const types = new Set(favorites.value.map((f) => f.type));
    if (selectedType.value !== FAV_TYPE) types.add(selectedType.value);
    await Promise.all(
      [...types].map((type) => fetchLive(type, true, true, true)),
    );
  } finally {
    refreshing.value = false;
  }
}

// in-game banner: a favorite that crossed its threshold since last check
watch(
  [live, categories, alertThreshold],
  () =>
    checkAlerts((f) => {
      const cat = categories.value.find((c) => c.type === f.type);
      const line = findFavLine(f);
      if (!cat || !line) return undefined;
      const row = buildRow(cat, line);
      return {
        price: line.primaryValue,
        item: {
          key: row.key,
          name: row.name,
          icon: row.icon,
          fromText: row.favFrom,
          toText: row.favTo,
        },
      };
    }),
  { immediate: true },
);

// keep favorites' categories up to date with live data
function fetchFavorites() {
  for (const type of new Set(favorites.value.map((f) => f.type))) {
    fetchLive(type);
  }
}
watch(selectedType, (t) => {
  if (t === FAV_TYPE) fetchFavorites();
});
watch(categories, fetchFavorites);

const rows = computed(() => {
  const query = search.value.toLowerCase();
  let list: Row[];
  if (selectedType.value === FAV_TYPE) {
    list = favorites.value.flatMap((f) => {
      const cat = categories.value.find((c) => c.type === f.type);
      const line = findFavLine(f);
      return cat && line ? [buildRow(cat, line)] : [];
    });
  } else {
    const cat = categories.value.find((c) => c.type === selectedType.value);
    if (!cat) return [];
    list = linesFor(cat.type).map((line) => buildRow(cat, line));
  }

  const filtered = query
    ? list.filter(
        (r) =>
          r.name.toLowerCase().includes(query) ||
          r.refName.toLowerCase().includes(query),
      )
    : list;

  const dir = sortDesc.value ? -1 : 1;
  const key = sortBy.value;
  return filtered.sort((a, b) => {
    const av =
      key === "price" ? a.value : key === "volume" ? a.volume : a.change;
    const bv =
      key === "price" ? b.value : key === "volume" ? b.volume : b.change;
    return (av - bv) * dir;
  });
});
</script>

<style lang="postcss">
/* Values copied from the Atziri Regex page, skin "braise" */
.ar-hub {
  --bg: rgb(var(--c-gray-900));
  --surface: rgb(var(--c-gray-800) / 0.92);
  --line: rgb(var(--c-gray-700));
  --fg: rgb(var(--c-gray-200));
  --muted: rgb(var(--c-gray-400));
  --accent: rgb(var(--c-blue-400));
  --accent-soft: rgb(var(--c-blue-900));
  --ok: #9cc46f;
  --bad: #d9584a;
  /* Atziri style "Bento" (maquette E): grotesque display, Inter body */
  --display: "Space Grotesk", "Inter", "Segoe UI", sans-serif;
  --body: "Inter", "IBM Plex Sans", system-ui, "Segoe UI", sans-serif;
  --mono: "Space Grotesk", "IBM Plex Mono", ui-monospace, Consolas, monospace;
  --radius: 12px;
  --ease: cubic-bezier(0.2, 0.8, 0.2, 1);
  --spring: cubic-bezier(0.34, 1.4, 0.64, 1);
  font-variant-numeric: tabular-nums;

  position: absolute;
  top: calc(var(--atz-y, 7vh) + 0.75rem);
  bottom: calc(var(--atz-y, 7vh) + 1.25rem);
  left: calc(var(--atz-x, 10vw) + 1.5rem);
  right: calc(var(--atz-x, 10vw) + 1.5rem);
  z-index: 1;
  display: flex;
  flex-direction: column;
  color: var(--fg);
  font-family: var(--body);
  font-size: 15px;
  line-height: 1.45;
}

.ar-hub button {
  font: inherit;
  cursor: pointer;
  border-radius: 8px;
  border: 1px solid var(--line);
  background: var(--surface);
  color: var(--fg);
  padding: 8px 14px;
  transition:
    border-color 0.25s,
    color 0.25s,
    background-color 0.25s,
    transform 0.3s var(--ease);
}

.ar-hub button:hover {
  border-color: color-mix(in srgb, var(--accent) 60%, var(--line));
}

.ar-hub button:active {
  transform: scale(0.97);
}

/* header on one line: brand (logo / tab name), tabs, then the actions and the
   converter on the right. Never two lines: in a narrow window the tabs shrink. */
.ar-top {
  position: relative;
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 8px;
  padding-block: 0;
}
.ar-top > * {
  flex: none;
}

.ar-hub .ar-settings-btn {
  order: 2;
  /* pushed to the right, before the converter */
  margin-left: auto;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 6px 12px;
  font-family: var(--display);
  font-size: 0.9rem;
  color: var(--muted);
}

.ar-hub .ar-top-actions {
  padding: 0;
  gap: 4px;
}

/* Paramètres / Détacher: icons only (their name shows on hover) */
.ar-hub .ar-top-actions button {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  box-sizing: border-box;
  height: 34px;
  padding: 6px 9px;
  color: var(--muted);
}
.ar-hub .ar-top-actions button > span {
  display: none;
}

.ar-hub .ar-top-actions button:hover {
  color: var(--accent);
}

.ar-brand {
  order: 0;
  display: flex;
  align-items: center;
  gap: 8px;
}

.ar-logo {
  width: 28px;
  height: 28px;
  border-radius: 8px;
  box-shadow: 0 0 0 1px var(--line);
  object-fit: cover;
  flex: none;
  transition: transform 0.5s var(--spring);
}

.ar-brand:hover .ar-logo {
  transform: rotate(-6deg) scale(1.06);
}

/* "Atziri / Stats" breadcrumb */
.ar-h1 {
  font-family: var(--display);
  margin: 0;
  font-weight: 700;
  font-size: 1.1rem;
  letter-spacing: -0.01em;
  color: var(--fg);
  animation: atz-fade-in 0.45s var(--ease);
}

.ar-h1::before {
  content: "Atziri";
  color: var(--muted);
  font-weight: 500;
}

.ar-h1::after {
  content: none;
}

.ar-h1 {
  display: flex;
  align-items: baseline;
}

.ar-h1::before {
  order: -2;
}

/* new version notice */
.ar-hub .ar-update {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 8px 0 0;
  padding: 6px 12px;
  border: 1px solid var(--accent);
  border-radius: 6px;
  background: var(--surface);
  color: var(--fg);
  text-decoration: none;
}

.ar-hub .ar-alert {
  border-color: #e05a4f;
  color: #f0b0a8;
}

.ar-hub .ar-update:hover {
  color: var(--accent);
}
.ar-hub .ar-update .ar-update-x {
  margin-left: auto;
  padding: 0 6px;
  border: none;
  background: none;
  color: var(--muted);
  font-size: 0.85rem;
}
.ar-hub .ar-update .ar-update-x:hover {
  color: var(--fg);
}

/* .tabs: flat labels, a sliding accent underline marks the open tab */
.ar-hub .ar-top > .ar-tabs {
  flex: 1 1 auto;
  min-width: 0;
}
.ar-tabs {
  order: 1;
  position: relative;
  display: flex;
  gap: 0;
  border-bottom: 1px solid var(--line);
}

.ar-tab-ind {
  position: absolute;
  bottom: -1px;
  left: 0;
  height: 2px;
  border-radius: 2px;
  background: var(--accent);
  box-shadow: 0 0 10px color-mix(in srgb, var(--accent) 70%, transparent);
  pointer-events: none;
  transition:
    transform 0.45s var(--ease),
    width 0.45s var(--ease);
}

.ar-hub .ar-tabs button {
  flex: 0 1 auto;
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  border: none;
  border-radius: 8px 8px 0 0;
  background: transparent;
  color: var(--muted);
  padding: 8px 10px;
  font-family: var(--display);
  font-weight: 500;
  font-size: 0.95rem;
}

.ar-hub .ar-tabs button:hover {
  color: var(--fg);
  background: rgb(var(--c-gray-800) / 0.5);
}

.ar-hub .ar-tabs button:active {
  transform: none;
}

.ar-hub .ar-tabs button[aria-selected="true"] {
  color: var(--fg);
}

.ar-hub .ar-tabs button[aria-selected="true"] .ar-tabfa {
  color: var(--accent);
  opacity: 1;
}

.ar-tabico {
  width: 22px;
  height: 22px;
  object-fit: contain;
  filter: drop-shadow(0 1px 3px rgba(0, 0, 0, 0.6));
  opacity: 0.75;
}

/* Converter, top right of the header */
.ar-converter-pos {
  order: 3;
}

/* small enough to stay at the end of the header line, as tall as the
   Paramètres / Détacher buttons */
.ar-converter {
  display: flex;
  align-items: center;
  gap: 4px;
  box-sizing: border-box;
  height: 34px;
  padding: 0 6px;
  border: 1px solid var(--line);
  border-radius: 8px;
  background: var(--surface);
  font-family: var(--mono);
  font-size: 11.5px;
  line-height: 1.15;
}

.ar-hub .ar-conv-input {
  width: 2.8rem;
  height: 24px;
  padding: 1px 5px;
  font-size: 11.5px;
}

.ar-conv-from {
  display: flex;
  gap: 1px;
}

.ar-hub .ar-conv-from button {
  padding: 1px;
  border-radius: 4px;
  background: transparent;
  border-color: transparent;
  opacity: 0.55;

  img {
    width: 18px;
    height: 18px;
  }

  &[aria-pressed="true"] {
    opacity: 1;
    border-color: var(--accent);
    background: var(--accent-soft);
  }
}

.ar-conv-eq {
  color: var(--muted);
}

.ar-conv-out {
  display: flex;
  flex-direction: column;
  gap: 0;
  min-width: 3.2rem;
}

.ar-conv-val {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 2px;

  img {
    width: 12px;
    height: 12px;
  }
}

/* "1 div = 1787 ex" lines: the amount and its orb, then the result */
.ar-conv-pair {
  white-space: nowrap;
  color: var(--muted);

  b {
    color: var(--fg);
    font-weight: 600;
  }
}

.ar-hub .ar-tabs .ar-tab-drop {
  box-shadow: inset 3px 0 var(--accent);
}
.ar-hub .ar-tabs .ar-tab-icononly {
  margin-left: auto;
  padding: 8px 12px;
  gap: 0;
}

.ar-hub .ar-cat {
  cursor: grab;

  &.is-drop {
    border-top: 2px solid var(--accent);
  }
}

.ar-unique-link {
  cursor: pointer;
  color: rgb(var(--c-blue-300));

  i {
    font-size: 10px;
    opacity: 0.6;
    margin-left: 3px;
  }

  &:hover {
    text-decoration: underline;
  }
}

/* Alerts and favorites */
.ar-badge {
  display: inline-block;
  min-width: 1.2rem;
  padding: 0 5px;
  margin-left: 4px;
  border-radius: 9px;
  font-family: var(--body);
  font-size: 11px;
  line-height: 1.2rem;
  text-align: center;
  color: #120d08;
  background: var(--accent);
}

.ar-hub .ar-star {
  border: none;
  background: transparent;
  padding: 0 2px;
  color: var(--muted);
  flex: none;

  &.is-on {
    color: var(--accent);
  }

  &:hover {
    color: var(--accent);
  }
}

.ar-star-ico {
  color: var(--accent);
  font-size: 16px;
  text-align: center;
  line-height: 24px;
}

.ar-hub .ar-alert {
  flex: none;
  padding: 0 6px;
  border-radius: 5px;
  font-family: var(--mono);
  font-size: 11.5px;
  background: rgb(var(--c-gray-900) / 0.8);
}

.ar-fav-settings {
  margin-top: 6px;
  font-size: 13px;
  color: var(--muted);
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}

.ar-hub .ar-threshold {
  width: 4rem;
  padding: 2px 6px;
}
.ar-fav-toast {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: var(--accent);
  cursor: pointer;
}
.ar-fav-move {
  flex: none;
  font-size: 12px;
  color: var(--muted);
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}
.ar-fav-edit-back {
  position: fixed;
  inset: 0;
  z-index: 60;
}
.ar-fav-edit {
  position: fixed;
  width: 340px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 12px 14px;
  border: 1px solid var(--accent);
  border-radius: 6px;
  background: var(--surface, #16120f);
  color: var(--fg);
  font-size: 13px;
  box-shadow: 0 6px 20px rgba(0, 0, 0, 0.6);
}
.ar-fav-edit-title {
  display: flex;
  align-items: center;
  gap: 6px;
  font-weight: 600;
}
.ar-fav-edit-title .fa-star {
  color: var(--accent);
}
.ar-fav-edit-x {
  margin-left: auto;
  border: none;
  background: none;
  color: var(--muted);
}
.ar-fav-edit-dir {
  display: flex;
  gap: 12px;
}
.ar-fav-edit-dir label {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  cursor: pointer;
}
.ar-fav-edit-btns {
  display: flex;
  gap: 8px;
}
.ar-fav-edit-btns button {
  padding: 3px 10px;
  border: 1px solid var(--line);
  border-radius: 3px;
  background: transparent;
  color: var(--fg);
}
.ar-fav-edit-btns .ar-fav-edit-ok {
  border-color: var(--accent);
  color: var(--accent);
}

/* Atziri Regex tab */
.ar-hub .ar-paste {
  flex: none;
  font-family: var(--display);
  letter-spacing: 0.04em;
  border-color: var(--accent);
  color: var(--accent);
}

.ar-regex-preview {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  padding: 6px 10px;
  border: 1px solid var(--line);
  border-radius: 6px;
  background: rgb(var(--c-gray-900) / 0.85);
  font-family: var(--mono);
  font-size: 13px;

  &.is-empty {
    color: var(--muted);
    font-family: var(--body);
  }
}

.ar-regex-msg {
  flex: none;
  color: var(--accent);
  font-size: 13px;
}

.ar-regex-frame {
  width: 100%;
  border: 1px solid var(--line);
  background: #0e0a09;
}

/* Historique tab */
.ar-session {
  width: 17rem;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.ar-session-label {
  font-family: var(--display);
  letter-spacing: 0.06em;
  font-size: 1.05rem;
  color: var(--accent);
}

.ar-kpi {
  display: grid;
  grid-template-columns: 1fr;
  gap: 6px;

  div {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 8px;
    padding: 4px 8px;
    border: 1px solid var(--line);
    border-radius: 6px;
    background: rgb(var(--c-gray-900) / 0.55);
  }
}

.ar-kpi-v {
  font-family: var(--mono);
  font-size: 15px;
  color: var(--fg);
}

.ar-past {
  margin-top: 6px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.ar-past-title {
  text-transform: uppercase;
  letter-spacing: 0.08em;
  font-size: 11px;
}

.ar-past-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 4px 8px;
  border: 1px solid var(--line);
  border-radius: 6px;
  font-size: 13px;
}

.ar-hub .ar-icon-btn {
  flex: none;
  padding: 3px 7px;
  font-size: 12px;
  color: var(--muted);
}

.ar-hrow {
  grid-template-columns: minmax(0, 1fr) 7.5rem 12rem 2.5rem;
}

.ar-tabfa {
  font-size: 18px;
  opacity: 0.75;
  filter: drop-shadow(0 1px 3px rgba(0, 0, 0, 0.6));
}

/* Navigateur tab */
.ar-browser {
  flex-direction: column;
  gap: 8px;
}

.ar-browser-bar {
  display: flex;
  align-items: center;
  gap: 6px;
}

.ar-hub .ar-browser-bar button {
  padding: 6px 10px;
  font-size: 13.5px;
}

.ar-address {
  flex: 1;
  min-width: 0;
}

.ar-hub .ar-quick {
  font-family: var(--display);
  letter-spacing: 0.04em;
  color: var(--muted);
}

.ar-webview {
  flex: 1;
  min-height: 0;
  display: flex;
  border: 1px solid var(--line);
  border-radius: 8px;
  overflow: hidden;
  background: var(--bg);
  transition: opacity 0.2s;
}

.ar-tabs button[aria-selected="true"] .ar-tabico {
  opacity: 1;
}

.ar-body {
  flex: 1;
  min-height: 0;
  display: flex;
  gap: 16px;
  padding-top: 16px;
}

/* fieldset + legend */
.ar-hub fieldset,
.ar-main {
  border: 1px solid var(--line);
  border-radius: var(--radius);
  background: var(--surface);
  margin: 0;
  padding: 14px 16px;
  min-width: 0;
  /* no backdrop blur: costly without GPU acceleration */
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.25);
  transition: border-color 0.3s;
}

.ar-hub legend {
  font-family: var(--display);
  font-size: 12.5px;
  font-weight: 500;
  color: var(--muted);
  padding: 0 4px;
}

.ar-nav-legend {
  flex: none;
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 0 4px 6px;
  font-family: var(--display);
  font-size: 12.5px;
  font-weight: 500;
  color: var(--muted);
  border-bottom: 1px solid var(--line);
}

/* only the categories scroll, under the fixed header */
.ar-nav-list {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
  overflow-y: auto;
}

/* small round icon button, not a category line */
.ar-hub .ar-nav .ar-refresh {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  padding: 0;
  font-size: 11px;
  color: var(--muted);
  border-radius: 50%;
}

.ar-hub .ar-nav .ar-refresh:hover:not(:disabled) {
  color: var(--accent);
  transform: none;
}

.ar-hub .ar-nav .ar-refresh:disabled {
  cursor: default;
  color: var(--accent);
}

.ar-nav {
  width: 14rem;
  flex: none;
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-height: 0;
  overflow: hidden;
}

/* .skinpick-like pressed buttons */
.ar-hub .ar-nav button {
  display: flex;
  align-items: center;
  gap: 8px;
  text-align: left;
  padding: 4px 10px;
  font-size: 13.5px;
}

.ar-catico {
  width: 24px;
  height: 24px;
  object-fit: contain;
  flex: none;
  filter: drop-shadow(0 1px 3px rgba(0, 0, 0, 0.6));
}

.ar-hub .ar-nav button {
  border-color: transparent;
  background: transparent;
  border-radius: 8px;
}

.ar-hub .ar-nav button:hover {
  background: rgb(var(--c-gray-900) / 0.6);
  border-color: transparent;
  transform: translateX(2px);
}

.ar-hub .ar-nav button[aria-pressed="true"] {
  border-color: transparent;
  color: rgb(var(--c-gray-900));
  background: var(--accent);
  font-weight: 600;
  box-shadow: 0 6px 18px color-mix(in srgb, var(--accent) 30%, transparent);
}

.ar-main {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.ar-main h2 {
  font-family: var(--display);
  font-weight: 700;
  margin: 0;
  letter-spacing: -0.01em;
  font-size: 1.35rem;
}

.ar-sub {
  color: rgb(var(--c-gray-300));
  font-size: 13px;
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.8);
}

.ar-search {
  font: inherit;
  padding: 8px 12px;
  border: 1px solid var(--line);
  border-radius: 10px;
  background: rgb(var(--c-gray-900) / 0.85);
  color: var(--fg);
  transition:
    border-color 0.25s,
    box-shadow 0.25s;
}

.ar-search:focus-visible {
  outline: none;
  border-color: var(--accent);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent) 22%, transparent);
}

.ar-empty {
  padding: 2rem;
  text-align: center;
  color: var(--muted);
}

.ar-table {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
}

.ar-list {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding-right: 4px;
}

/* rows look like .favitem cards */
.ar-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 12rem 5.5rem 7rem 5.5rem;
  align-items: center;
  gap: 12px;
  padding: 7px 12px;
  border: 1px solid var(--line);
  border-radius: 10px;
  background: rgb(var(--c-gray-900) / 0.55);
  transition:
    border-color 0.25s,
    background-color 0.25s,
    transform 0.3s var(--ease);
}

.ar-row:hover {
  border-color: color-mix(in srgb, var(--accent) 55%, var(--line));
  background: rgb(var(--c-gray-800) / 0.9);
  transform: translateX(3px);
}

/* first rows slide in one after the other when the list appears */
.ar-list > .ar-row:nth-child(-n + 20) {
  animation: atz-rise 0.45s var(--ease) both;
}
.ar-list > .ar-row:nth-child(2) {
  animation-delay: 30ms;
}
.ar-list > .ar-row:nth-child(3) {
  animation-delay: 60ms;
}
.ar-list > .ar-row:nth-child(4) {
  animation-delay: 90ms;
}
.ar-list > .ar-row:nth-child(5) {
  animation-delay: 120ms;
}
.ar-list > .ar-row:nth-child(6) {
  animation-delay: 150ms;
}
.ar-list > .ar-row:nth-child(7) {
  animation-delay: 180ms;
}
.ar-list > .ar-row:nth-child(n + 8) {
  animation-delay: 210ms;
}

.ar-row--head {
  border: none;
  border-bottom: 1px solid var(--line);
  border-radius: 0;
  background: transparent;
  font-size: 12.5px;
  font-family: var(--display);
  font-weight: 500;
  color: var(--muted);
  padding-bottom: 8px;
  margin-bottom: 6px;
}

.ar-row--head:hover {
  border-color: var(--line);
  background: transparent;
  transform: none;
}

.ar-hub .ar-sort {
  border: none;
  background: transparent;
  padding: 0;
  text-align: right;
  color: var(--muted);
  font-size: 12.5px;
}

.ar-hub .ar-sort:hover {
  color: var(--accent);
}

.ar-center {
  text-align: center;
}

.ar-item {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.ar-icon {
  width: 32px;
  height: 32px;
  object-fit: contain;
  flex: none;
  filter: drop-shadow(0 1px 3px rgba(0, 0, 0, 0.6));
}

.ar-price {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
  font-family: var(--mono);
}

.ar-price-cell {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 5px;
}

.ar-price-chaos {
  color: var(--muted);
}

.ar-cur {
  width: 20px;
  height: 20px;
}

.ar-cur-sm {
  width: 14px;
  height: 14px;
}

.ar-num {
  text-align: right;
  font-family: var(--mono);
  font-size: 13.5px;
}

.ar-muted {
  color: var(--muted);
}

.ar-ok {
  color: var(--ok);
}

.ar-bad {
  color: var(--bad);
}

.ar-spark svg {
  width: 100%;
  height: 24px;
}

/* ---- Atziri style "Bento": smooth animations ----
   v-show restarts a CSS animation each time a tab is shown again, so every
   pane fades in when its tab is opened and its blocks follow one by one. */
@keyframes atz-rise {
  from {
    opacity: 0;
    transform: translateY(10px);
  }
  to {
    opacity: 1;
    transform: none;
  }
}

@keyframes atz-fade-in {
  from {
    opacity: 0;
    transform: translateX(-6px);
  }
  to {
    opacity: 1;
    transform: none;
  }
}

.ar-hub > .ar-body {
  animation: atz-fade-in 0.3s var(--ease) both;
}

.ar-hub > .ar-body:not(.ar-browser) > * {
  animation: atz-rise 0.5s var(--ease) both;
}
.ar-hub > .ar-body:not(.ar-browser) > :nth-child(2) {
  animation-delay: 60ms;
}
.ar-hub > .ar-body:not(.ar-browser) > :nth-child(3) {
  animation-delay: 120ms;
}
.ar-hub > .ar-body:not(.ar-browser) > :nth-child(4) {
  animation-delay: 180ms;
}
.ar-hub > .ar-body:not(.ar-browser) > :nth-child(n + 5) {
  animation-delay: 240ms;
}

.ar-hub fieldset:hover,
.ar-main:hover {
  border-color: color-mix(in srgb, var(--fg) 14%, var(--line));
}

.ar-badge {
  animation: atz-pop 0.5s var(--spring) both;
}

@keyframes atz-pop {
  from {
    transform: scale(0.4);
    opacity: 0;
  }
  to {
    transform: none;
    opacity: 1;
  }
}

@media (prefers-reduced-motion: reduce) {
  .ar-hub *,
  .ar-hub *::before,
  .ar-hub *::after {
    animation: none !important;
    transition: none !important;
  }
}
</style>
