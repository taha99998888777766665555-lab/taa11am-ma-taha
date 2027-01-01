# فهرس إعادة الإنتاج — مصنع الأصوات

أُنشئ: 2027-01-02T02:29+03:00 · المالك: voice-factory / models researcher (task agent)

## البيئة
```
{
 "python": "3.10.12",
 "cpu": "2 vCPU Intel Xeon AVX-512, no GPU/CUDA",
 "ram_mb": 1982,
 "numpy": "1.26.4",
 "torch": "2.14.1+cpu",
 "librosa": "0.11.0",
 "soundfile": "0.14.0",
 "asr": [
  "faster-whisper base (int8)",
  "faster-whisper small (int8)"
 ],
 "speaker_embedding": "speechbrain/spkrec-ecapa-voxceleb",
 "notes": "All work local. No owner recording uploaded to any external voice service; the only external call was the VoxCPM2 public demo with one owner-approved sentence."
}
```

## التجارب

| المعرّف | التجربة | سكربتات | مدخلات | مخرجات |
|---|---|---|---|---|
| `E1-ivc-splitting` | تقطيع تسجيلات ElevenLabs IVC الستة إلى مقاطع | 2 | 6 | 10 |
| `E2-number-composition` | تركيب الأعداد المركبة 21-99 | 4 | 1 | 2 |
| `E3-math-problems` | تركيب مسائل الجمع والطرح بصيغتين | 1 | 1 | 6 |
| `E4-openvoice-conversion` | تحويل صوت المالك إلى هويات OpenVoice V2 | 5 | 5 | 4 |
| `E5-voxcpm2-voice-design` | اختبار VoxCPM2 لتصميم صوت طفولي (مساحة عامة) | 3 | 3 | 2 |
| `E6-tinyvoca-generation` | توليد مباشر بأصوات tiny-voca | 4 | 4 | 4 |
| `E7-engine-benchmarks` | قياسات محركات عربية (Piper, Supertonic, Nabra, Silma, MeanVC2) | 9 | 0 | 26 |

### E1-ivc-splitting — تقطيع تسجيلات ElevenLabs IVC الستة إلى مقاطع

**الطريقة:** word-level timestamps (faster-whisper base) -> cut at midpoints of inter-word gaps -> trim -42 dB -> 8 ms fades; 44.1 kHz mono

**تحفّظات:** d_90 first cut at 10.78 s, later found truncated; re-cut 9.96-11.04 s (d_90b). Original cut preserved.

**السكربتات:**
- `ivc_words.py` — sha256 `f64d507b94cfd844df64ab3509266af4…`
- `cut_segments.py` — sha256 `136a92e51834da01ccbb4895db1f1048…`
**المدخلات:**
- `ElevenLabs_2027_01_01T20_03_11_Taha_Mohamed_Arabic_ivc_s75_sim75-97cc60ab.mp3` — sha256 `a521ecf90ebbfee7bd570f46c36762c0…`
- `ElevenLabs_2027_01_01T20_07_51_Taha_Mohamed_Arabic_ivc_s75_sim75-8e49f97c.mp3` — sha256 `9a8045123cbd0effb52fc3671764af7b…`
- `ElevenLabs_2027_01_01T20_28_32_Taha_Mohamed_Arabic_ivc_s75_sim75-b1fb5044.mp3` — sha256 `7f390e600fbae7610a90050e397b0a9d…`
- `ElevenLabs_2027_01_01T20_31_52_Taha_Mohamed_Arabic_ivc_s75_sim75-4e6c87c0.mp3` — sha256 `24ab11dd96d4104618428244cfbacba1…`
- `ElevenLabs_2027_01_01T20_33_16_Taha_Mohamed_Arabic_ivc_s75_sim75-8b62c0a8.mp3` — sha256 `e3e89d4f337f521e86d1639701d1fdb7…`
- `ElevenLabs_2027_01_01T20_36_34_Taha_Mohamed_Arabic_ivc_s75_sim75-6406f76e.mp3` — sha256 `a74bf3b8bf2539fd24fa9bd244a196fa…`
**المخرجات:**
- `map.json` — sha256 `d0f3f6973d1c486c64177765c2c0c812…`
- `n_01.wav` — sha256 `766fb8b15c67b6d3a1fe97d2ad2a8cc6…`
- `n_05.wav` — sha256 `b3d847fa3ed21119541620e9a15825d8…`
- `n_09.wav` — sha256 `2a85fe2ccba362488a3fc651d64cdf7b…`
- `n_09_wide.wav` — sha256 `1da13d0a81a7222c133117e5886a60ec…`
- `d_60.wav` — sha256 `4aa857ad09fa485873919bca64825eac…`
- `d_90.wav` — sha256 `613c60141c39fac124dd193152e8ca64…`
- `d_90b.wav` — sha256 `e66dce34eeeaa1b40d937ca65fbc83ea…`
- `e_60.wav` — sha256 `ba46f2092f0687e8ca86a30dd1ddd4a6…`
- `e_80.wav` — sha256 `fe8c530107423e013ec6bf97b2e69d2b…`

### E2-number-composition — تركيب الأعداد المركبة 21-99

**الطريقة:** unit + waw+tens, 45 ms seam; per-segment loudness -20 dBFS (max +-5 dB), peak ceiling -1.5 dBFS; 66/69/76/88 rebuilt as unit + waw + plain tens (30 ms)

**تحفّظات:** CER is relative to intended text and unstable on 1.5-2.5 s clips; owner ear decides. v2 manifest carried over CER for 92-99; corrected in v3.

**السكربتات:**
- `build_numbers.py` — sha256 `604c5970dfb7bf8a63589726156e0652…`
- `build2.py` — sha256 `e8061c19743a848f6fefd76c1ef2225a…`
- `join_metrics3.py` — sha256 `19b411547663a47b40692aea7acc58f3…`
- `inspect72.py` — sha256 `a21aecd74018d554414ab89127932b25…`
**المدخلات:**
- `map.json` — sha256 `d0f3f6973d1c486c64177765c2c0c812…`
**المخرجات:**
- `numbers_set_72_v3.zip` — sha256 `44ec101337ea18a305f82e5530f391af…`
- `numbers_set_72_v3.manifest.json` — sha256 `8f091a37097a426123822939d0c119a4…`

### E3-math-problems — تركيب مسائل الجمع والطرح بصيغتين

**الطريقة:** 150 ms around operators, 190 ms before ysawi, 230 ms before the question phrase

**تحفّظات:** prob3 (3+4) drops arbaea in ASR; the arbaea clip is the shortest (1.06 s).

**السكربتات:**
- `build2.py` — sha256 `e8061c19743a848f6fefd76c1ef2225a…`
**المدخلات:**
- `map.json` — sha256 `d0f3f6973d1c486c64177765c2c0c812…`
**المخرجات:**
- `prob3_full.wav` — sha256 `eb1413561b087a846905d50483e581da…`
- `prob3_q.wav` — sha256 `0ac9271620d360990b9043ccbdbff088…`
- `prob_add_full.wav` — sha256 `f436b2142a7ec72497f0742e53d3772b…`
- `prob_add_q.wav` — sha256 `09b55af78fa863bc6914de114897dbdc…`
- `prob_sub_full.wav` — sha256 `d654733ffc50be363e557adad45f0b32…`
- `prob_sub_q.wav` — sha256 `e826d2a3f12b5d1520a9c50a2de1a821…`

### E4-openvoice-conversion — تحويل صوت المالك إلى هويات OpenVoice V2

**الطريقة:** 8 silence-cut chunks converted one at a time (full file OOM-kills at 1.98 GB), 10 ms crossfade, 22.05 -> 24 kHz

**تحفّظات:** r_F0 0.86-0.88 for the older identities, 0.22/-0.16 for the small ones.

**ملاحظة:** reference identity clips persisted under voice_repro/refs so the experiment is re-runnable after /tmp is wiped

**السكربتات:**
- `own_conv_chunked.py` — sha256 `4a1bea6a75722e232f9fc42c9f08906e…`
- `own_concat2.py` — sha256 `ad31447e63d80c82d89507cd33555ca3…`
- `own_chunk_metrics.py` — sha256 `edefa50f3ab57e65ae32e85c64234f35…`
- `own_ecapa.py` — sha256 `36c28091721ebbf6b37ba85a3c1e612b…`
- `own_cer5.py` — sha256 `c225ea68af88e0d83f402e76ae0f26cd…`
**المدخلات:**
- `00_original.m4a` — sha256 `9d642869d603cf0b6738591d85cc1312…`
- `id_boy_older_sm3.wav` — sha256 `f46c1c941badf5da217b5c9ba26e0966…`
- `id_girl_older_a000.wav` — sha256 `c5cddced2820cd63752c4b9a1b9100d8…`
- `id_girl_small_sf1_p2.wav` — sha256 `895fe42e1b03bc81ea2315ad3227b9eb…`
- `id_boy_small_sm3_p3.wav` — sha256 `75a6a97a79f7c98531e9a24ec9192687…`
**المخرجات:**
- `faisal_converted.mp3` — sha256 `cbb8f6048b5c15ca136c14131cfd4309…`
- `maryam_converted.mp3` — sha256 `7c248bb79fd443ecec5c45794d319827…`
- `noor_converted.mp3` — sha256 `2aae5f2dcf6619d7ae270533eeb086ac…`
- `walad_converted.mp3` — sha256 `35d79119359e1e356d55c508f7c7c1e8…`

### E5-voxcpm2-voice-design — اختبار VoxCPM2 لتصميم صوت طفولي (مساحة عامة)

**الطريقة:** gradio API /generate on openbmb-voxcpm-demo.hf.space (cpu-basic public queue); 7 attempts, 2 usable

**تحفّظات:** External service. Apache-2.0; OpenBMB/VoxCPM issue #475 registered as an open question.

**ملاحظة:** cannot be re-run without a new owner approval: the owner authorised exactly one sentence for the external Space

**السكربتات:**
- `vox_test.py` — sha256 `cbd557204635e1a74392f631f53dd565…`
- `vox_retry.py` — sha256 `201f75d4875c888ea6789380213bc1f6…`
- `vox_measure.py` — sha256 `f4e4972241e460515506a8ee348f7301…`
**المدخلات:**
- sentence: أَحْسَنْتَ يَا بَطَلُ، هَيَّا نَتَعَلَّمُ مَعًا
- design prompt faisal: A cheerful, clear, natural young boy's voice, about eight years old, speaking Modern Standard Arabic, warm and
- design prompt noor: A cute, clear, natural little girl's voice, about six years old, speaking Modern Standard Arabic, sweet and fr
**المخرجات:**
- `faisal_1.mp3` — sha256 `38f7d5f3384e6c693c21ada42f0e8e75…`
- `noor_1.mp3` — sha256 `0f4e41c54a6b2a7f1fb046a9448d5f6f…`

### E6-tinyvoca-generation — توليد مباشر بأصوات tiny-voca

**الطريقة:** onnxruntime CPU, voice ids 4 (sf1) and 5 (sm3), peak-normalised to 0.9

**تحفّظات:** pitch_shift is broken (pins F0 at 301 Hz, spread 0.1 st, CER 11-37%); natural voices only.

**ملاحظة:** model weights persisted under voice_repro/models (21,374,796 bytes, sha256 5e4d26c9188345142080dd84f1382678e8ec066798bdf36607a42ad23ab2d1ca)

**السكربتات:**
- `tv_direct.py` — sha256 `1a3f3eb571265e7ad245c367a63beb75…`
- `tv_allvoices.py` — sha256 `d14be0abe0b7dc99750fd991bb63784c…`
- `tv_identities.py` — sha256 `372f5f38387eeb6d6d14eb5f400ac580…`
- `tv_shift.py` — sha256 `cad41c75d4a83937f155f826eb86bc2b…`
**المدخلات:**
- `tiny-voca-arabic-v2.1.onnx` — sha256 `5e4d26c9188345142080dd84f1382678…`
- `tiny-voca-arabic-v2.1.model.json` — sha256 `e622c35c3a872633b6655da174fd20fc…`
- weights source: huggingface.co/oddadmix/tiny-voca-arabic-v2.1 (Apache-2.0)
- sentence: هَيَّا نَتَعَلَّمُ حَرْفَ الْبَاءِ مَعًا. الْبَاءُ فِي بَيْتٍ وَبَابٍ وَبَطَّةٍ.
**المخرجات:**
- `faisal_am6.mp3` — sha256 `5ded7d339df7fbb334358227811d535e…`
- `faisal_sm3.mp3` — sha256 `8307ff1cd2390fe0b163ac83ea393f0b…`
- `noor_pf4.mp3` — sha256 `9bf810149d61a089dbf42f975fcf1aab…`
- `noor_sf1.mp3` — sha256 `cebd32730c4d13e1e4d87b34024d97b4…`

### E7-engine-benchmarks — قياسات محركات عربية (Piper, Supertonic, Nabra, Silma, MeanVC2)

**الطريقة:** each engine on CPU with its published weights; CER on diacritised sentences; F0 by pyin

**تحفّظات:** Silma cannot load (2.48 GB checkpoint vs 1.98 GB RAM). MeanVC2 speaker encoder blocked (Drive-only, unlicensed).

**السكربتات:**
- `piper_quality.py` — sha256 `af1b619736d790038f4903fa3e73f6e4…`
- `nabra_test.py` — sha256 `0ff0cdf17d85ee994e5d6b2942c144dc…`
- `meanvc_run.py` — sha256 `2bd64af620d3239b7b351b633c02ded0…`
- `meanvc_sb.py` — sha256 `a07cc1670bf47975a3979c2a770b3fb6…`
- `meanvc_resemb.py` — sha256 `b92024a168be107b4d1cbbcf9601424b…`
- `ov_bench.py` — sha256 `967b809a48f2851ff1026eb85414cf7d…`
- `ov_eval.py` — sha256 `f69d6d9b584ff95815bbe310e3671317…`
- `ov_test.py` — sha256 `c7278c386eaa0965c4b5e564d10461db…`
- `ov_pairs.py` — sha256 `1bf6869a969138193b58d3c9d19ba740…`
**المخرجات:**
- `01-source-sf1.mp3` — sha256 `c9a9bf2b67940184e5596f67dc2c8e04…`
- `02-target-sm3-clean.mp3` — sha256 `01bec4ddad18df4a80cd2270dff2aec6…`
- `03-converted-tau0.3.mp3` — sha256 `f1fbf3fd8e9a7c5eb1c2263b3b192a49…`
- `04-converted-tau0.6.mp3` — sha256 `f478a80cbbc481bed440977fbeb36664…`
- `05-failed-pitchshifted-target.mp3` — sha256 `9bb18118f8420ee7b0a5a3c0219a4647…`
- `1-piper-clartts-tashkeel.mp3` — sha256 `5eadfd22c3a89b0db5884fe7b0c6030f…`
- `2-piper-clartts-plain.mp3` — sha256 `e03ef389664d99b4e06dbaf177285cf7…`
- `3-piper-kareem.mp3` — sha256 `d9c07d6dc3ab6d4e6b712c448ae40fc7…`
- `4-piper-emirati.mp3` — sha256 `e904ce6a370fb428ddcca08a3a06e57d…`
- `5-supertonic-M1.mp3` — sha256 `e59014f7c5a7cb1d65b1cecde48208cd…`
- `6-supertonic-F1.mp3` — sha256 `28336da59988fc17d3feb8e18c555585…`
- `7-supertonic-F3.mp3` — sha256 `e691fd1cf8aa90cd2be4fe18fce2bb62…`
- `00-source-piper-clartts.mp3` — sha256 `5eadfd22c3a89b0db5884fe7b0c6030f…`
- `01-nabra-tashkeel.mp3` — sha256 `c7f145acbe3b940fd910bfc918cd8cc5…`
- `02-nabra-plain.mp3` — sha256 `4fabbb2a925872b210c527aec90274e2…`
- `03-nabra-madrasa.mp3` — sha256 `3e09cc7543df7be145783048d1f17000…`
- `04-nabra-mudarrisa.mp3` — sha256 `9507539a173fed5ed7d9cda6cefe2240…`
- `05-openvoice-clartts-to-F1.mp3` — sha256 `6840744b7c02a9a25798a0768eab87b7…`
- `05-openvoice-clartts-to-M1.mp3` — sha256 `07ab00b4997ea5394892dcf89d069b94…`
- `05-openvoice-clartts-to-emirati.mp3` — sha256 `e51d44febd0195a4bd7cee28c2a81462…`
- `assistant-female-a000.mp3` — sha256 `dbf36b8fc8f733dd390ccff136ff5fdc…`
- `id_boy_older_sm3.mp3` — sha256 `2a25864d2d27399842db7e76ede9e46d…`
- `id_boy_small_sm3_p3.mp3` — sha256 `5cafba6fe5b1f44622da638d99520636…`
- `id_girl_older_a000.mp3` — sha256 `1734ea0c204f257909ead4075bd6f72c…`
- `id_girl_small_sf1_p2.mp3` — sha256 `65b108c80b0449b75afa4e9160baaff3…`
- `story-female-sf1.mp3` — sha256 `2fc709575cabbd25f7c933235510a5e7…`

## حدود معروفة

- قياس CER غير مستقر على المقاطع القصيرة (1.5–2.5 ثانية): الملف نفسه يعطي نتائج مختلفة بين تشغيلين. الأرقام تُستخدم لتضييق الشك لا لإثبات الجودة، وأذن المالك هي الحكم.
- `faster-whisper base` يسيء سماع س/ث ويسقط التاء المربوطة، ويُهلوس جملًا إنجليزية على الذيل المقطوع. المانيفست يوثّق النص المسموع لكل رقم حتى يُقرأ الحكم في سياقه.
- ذاكرة 1.98 GB تمنع تحويل ملف 110 ثانية كاملًا بـOpenVoice وتُسقط Silma TTS. كل علاج موثّق في التجربة المعنية.
- مساحة VoxCPM2 العامة كانت على cpu-basic بطابور 80–200 طلب؛ 7 محاولات أعطت عينتين صالحتين.