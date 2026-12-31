# حالات المكوّنات

## القياس قبل العمل

| الحالة | الورود | القواعد | ما يفعله التطبيق اليوم |
|---|---|---|---|
| `:hover` | ٩٨ | ٦٨ | رفع أو تظليل — ٤٥ قيمة transform مختلفة |
| `:disabled` | ٦٨ | ٤٣ | ست قيم تعتيم مختلفة + قاعدة واحدة بلا أثر بصري |
| `:focus-visible` | ٥٧ | ٢٧ | ٩ حلقات بألوان وسماكات مختلفة |
| `:active` | ٥١ | ٤٨ | ١٢ قيمة انضغاط مختلفة |

## الاصطلاح (عقد `ui-system/states.css`)

- **hover**: رفع (`--ui-state-hover-lift` = `translateY(-2px)`) أو تظليل خلفية — لا الاثنان.
- **active**: انضغاط (`--ui-state-press` = `scale(0.97)`) أو هبوط (`--ui-state-press-sink`)، درجة واحدة.
- **focus-visible**: حلقة ظاهرة دائمًا (`4px solid #0b3d91`، إزاحة `3px`) — وهي القيمة
  الفعلية في ui2.css، لا `#ff6f00` المعلنة في style.css لقاعدة أضيق.
- **disabled**: تعتيم أو تبديل لون/خلفية — لا الاثنان، ولا «بلا شيء».
- **الانتقال**: `--ui-state-transition-quick` (`0.15s`) أو `--ui-state-transition-press`.
- **اللمس**: لا وظيفة على hover وحده.

## ما طُبّق فعلًا

٤٩ استبدالًا مرقّمًا `S-0001…S-0049` داخل قواعد الحالات في style.css: كل قيمة
`transform`/`outline`/`transition` تساوي قيمة رمز صارت `var(--رمز, القيمة)`. صفر تغيير
بصري، ضمن نفس إثبات الفك الحرفي لـ style.css.

## الانحرافات المقيسة (تحتاج قرارًا، لم تُغيَّر)

**١) حلقات التركيز — ٩ صيغ مختلفة:**

| الصيغة | عدد القواعد |
|---|---|
| `3px solid var(--a2-accent) / 2px` | ٣ |
| `4px solid var(--ui-white, #fff) / 2px` | ٣ |
| `none / ` | ٢ |
| `3px solid var(--ui-cyan-800, #0f766e) / 2px` | ٢ |
| `3px solid var(--ui-amber-500d, #f0b52b) / 2px` | ٢ |
| `4px solid #ff6f00 / 3px` | ١ |
| `3px solid var(--ui-blue-800c, #0369a1) / 2px` | ١ |
| `3px solid var(--ui-blue-700b, #0284c7) / 3px` | ١ |
| `3px solid var(--ui-green-800b, #15803d) / 2px` | ١ |
| `3px solid var(--ui-green-700b, #16a34a) / 3px` | ١ |
| `3px solid var(--ui-orange-700, #b45309) / 2px` | ١ |
| `3px solid var(--ui-orange-700d, #d97706) / 3px` | ١ |
| `3px solid var(--ui-cyan-800, #0f766e) / 3px` | ١ |
| `4px solid var(--ui-amber-500f, #cdaa5a) / 3px` | ١ |
| `4px solid var(--aj-navy) / 3px` | ١ |
| `4px solid var(--wb-ink) / 3px` | ١ |
| `3px solid var(--wb-ink) / 2px` | ١ |
| `4px solid var(--ui-amber-600c, #ffb300) / 6px` | ١ |
| `4px solid var(--ui-blue-600c, #2563eb) / 2px` | ١ |
| `4px solid #ffd23f / 3px` | ١ |

**٢) ٤٥ مكوّنًا له `:hover` بلا أي `:focus-visible`** (أعلى ٢٠ بالتكرار):

| المكوّن | قواعد hover |
|---|---|
| `body.calm-mode` | ٢٤ |
| `.menu` | ٢ |
| `.primary` | ٢ |
| `.secondary` | ٢ |
| `.success` | ٢ |
| `.danger` | ٢ |
| `.game-launch-card` | ٢ |
| `.letter-race-game-card` | ١ |
| `.game-balloon` | ١ |
| `.race-top-btn` | ١ |
| `.race-listen-btn` | ١ |
| `.letter-race-gate` | ١ |
| `.race-control-btn` | ١ |
| `.race-control-select` | ١ |
| `.matching-game-card` | ١ |
| `.profile-chip` | ١ |
| `.avatar-option` | ١ |
| `.store-item` | ١ |
| `.addition-level-card-btn` | ١ |
| `.addition-toolbar-btn` | ١ |

**٣) قاعدة تعطيل بلا أثر بصري:** `.aj-frame-cell-btn:disabled` تضع `opacity: 1` فقط،
فتبدو الزر مُتاحًا وهو معطّل.

**٤) التعتيم عند التعطيل:** ست قيم (`.35`, `.4`, `.45`, `.55`, `1`, وبلا تعتيم) — الاصطلاح
اختار `0.55` للعناصر الجديدة فقط.
