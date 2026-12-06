<template>
  <input
    @keyup="handleKeyup"
    @keydown.prevent
    @mousedown="handleMousedown"
    @mouseup="preventMouseKey"
    @auxclick="preventMouseKey"
    title="Touche, ou clic molette / bouton latéral de la souris sur ce champ"
    :placeholder="modelValue || t('settings.no_key')"
    :class="{ 'placeholder-red-400': !modelValue }"
    class="rounded bg-gray-900 px-1 text-center font-poe"
  />
</template>

<script lang="ts">
import { defineComponent, PropType } from "vue";
import { useI18n } from "vue-i18n";
import { KeyToCode, hotkeyToString, domButtonToMouseKey } from "@ipc/KeyToCode";

export default defineComponent({
  emits: ["update:modelValue"],
  props: {
    modelValue: {
      type: String as PropType<string | null>,
      default: null,
    },
    noModKeys: {
      type: Boolean,
      default: false,
    },
    required: {
      type: Boolean,
      default: false,
    },
  },
  setup(props, ctx) {
    const { t } = useI18n();

    return {
      t,
      // Atziri Exchange: middle / side mouse buttons, clicked on the field
      handleMousedown(e: MouseEvent) {
        const key = domButtonToMouseKey(e.button);
        if (!key) return;
        e.preventDefault();
        e.stopPropagation();
        const code = hotkeyToString([key], e.ctrlKey, e.shiftKey, e.altKey);
        if (props.noModKeys && code.includes("+")) return;
        ctx.emit("update:modelValue", code);
      },
      preventMouseKey(e: MouseEvent) {
        if (domButtonToMouseKey(e.button)) {
          e.preventDefault();
          e.stopPropagation();
        }
      },
      handleKeyup(e: KeyboardEvent) {
        e.preventDefault();
        e.stopPropagation();

        if (e.code === "Backspace") {
          if (!props.required) {
            ctx.emit("update:modelValue", null);
          }
          return;
        }

        let { code, ctrlKey, shiftKey, altKey } = e;

        if (code.startsWith("Key")) {
          code = code.slice("Key".length);
        } else if (code.startsWith("Digit")) {
          code = code.slice("Digit".length);
        } else if (e.key === "Cancel" && code === "Pause") {
          code = "Cancel";
        }

        if ((KeyToCode as Record<string, number>)[code]) {
          code = hotkeyToString([code], ctrlKey, shiftKey, altKey);
          if (code.includes("F12")) return;
          if (props.noModKeys && code.includes("+")) return;
          ctx.emit("update:modelValue", code);
        }
      },
    };
  },
});
</script>
