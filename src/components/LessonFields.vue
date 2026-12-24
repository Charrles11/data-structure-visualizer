<script setup>
import { ref, nextTick } from 'vue'
import { usePlayerStore } from '@/stores/player'
const props = defineProps({ form: { type: Object, required: true } })
const player = usePlayerStore()
const defaults = () => props.form.inputs.map((f) => f.initial)
const draft = ref(player.values.length ? [...player.values] : defaults())
const issue = ref(null)
const root = ref(null)
async function apply() {
  const data = [...draft.value]
  const { index, error } = props.form.parse(data)
  if (!error && player.load(player.algoKey, data)) {
    issue.value = null
    player.play()
    return
  }
  issue.value = { index: index ?? 0, error: error || '未能生成演示，请检查输入。' }
  await nextTick()
  root.value?.querySelector('[aria-invalid=true]')?.focus()
  root.value?.querySelector('[role=alert]')?.scrollIntoView({ block: 'nearest' })
}
function reset(example) {
  draft.value = example ? [example] : defaults()
  issue.value = null
  root.value?.querySelector('input')?.focus()
}
</script>
<template>
  <form
    ref="root"
    class="lesson-fields"
    @submit.prevent="apply"
    @input="issue = null"
    @focusin="player.pause()"
  >
    <label v-for="(field, i) in form.inputs" :key="field.label" :class="{ short: field.short }">
      {{ field.label }} {{ form.examples ? '（1–12 项，−99 至 99，重复跳过）' : '' }}
      <input
        v-model="draft[i]"
        :aria-label="field.label"
        :placeholder="field.hint"
        :title="field.hint"
        :aria-invalid="issue?.index === i"
        :aria-describedby="issue?.index === i ? 'lesson-field-error' : undefined"
        autocomplete="off"
        spellcheck="false"
        autocapitalize="off"
      />
    </label>
    <div class="buttons">
      <button class="btn btn--primary" type="submit">创建</button>
      <button class="btn" type="button" @click="reset()">填入示例</button>
      <button
        class="btn"
        type="button"
        v-for="(example, label) in form.examples"
        :key="label"
        @click="reset(example)"
      >
        {{ label }}
      </button>
    </div>
    <p v-if="issue" role="alert" id="lesson-field-error">{{ issue.error }}</p>
  </form>
</template>
<style scoped>
.lesson-fields:has(.buttons button:nth-child(3)) label {
  flex-basis: 100%;
}
.lesson-fields .buttons {
  flex-wrap: wrap;
}
.lesson-fields {
  display: flex;
  flex: none;
  flex-wrap: wrap;
  align-items: end;
  gap: 8px;
  padding: 8px 12px;
  background: var(--bg1);
  border-top: 1px solid var(--border);
  font-size: 13px;
}
label {
  display: grid;
  gap: 4px;
  flex: 1 1 106px;
  min-width: 0;
  color: var(--text2);
}
label.short {
  flex: 0 1 76px;
}
input {
  min-width: 0;
  width: 100%;
  height: 34px;
  padding-inline: 7px;
  color: var(--text1);
  background: var(--bg2);
  font: 14px var(--font-mono);
  border: 1px solid var(--border);
  border-radius: 6px;
}
input:focus {
  outline: 2px solid var(--primary);
  outline-offset: 1px;
}
input[aria-invalid='true'] {
  border-color: var(--error);
}
.buttons {
  display: flex;
  gap: 6px;
  margin-left: auto;
}
button {
  min-height: 34px;
  padding-inline: 10px;
  font-size: 13px;
}
:root[data-theme='dark'] .btn--primary {
  color: var(--bg1);
}
p {
  margin: 0;
  flex-basis: 100%;
  color: var(--error);
}
@media (max-width: 900px) {
  input {
    font-size: 16px;
  }
  button {
    min-height: 38px;
  }
}
</style>
