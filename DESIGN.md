# DESIGN.md — Standar Engineering Referensi

> **Versi:** 2.0.0 · **Terakhir diperbarui:** 2026-12-17
> **Pasangan wajib:** `AGENTS.md` (ringkasan operasional untuk AI coding agent).
> **Tujuan:** Menjaga kode di repositori ini tetap konsisten, mudah dibaca, teruji, dan terasa seperti ditulis satu engineer profesional.

---

## Daftar Isi

0. Keyword Aturan & Prioritas
1. Filosofi Inti
2. Standar Global (Lintas Bahasa)
3. Struktur Repositori & Folder
4. Konvensi Penamaan
5. Standar per Bahasa
6. Arsitektur & Desain Fungsi
7. Komentar, Dokumentasi, Error Handling & Logging
8. Testing & Quality Gates
9. Keamanan
10. Dependency, Package Manager & Konfigurasi
11. Git & Commit
12. Tooling & Formatting
13. Lampiran Khusus: Notebook & Pipeline Data (Colab / ML / Media)
14. Definition of Done
15. Lampiran: Template Wajib

---

## 0. Keyword Aturan & Prioritas

| Keyword        | Arti                                                                    |
| -------------- | ----------------------------------------------------------------------- |
| **WAJIB**      | Tidak boleh dilanggar. Pelanggaran = hasil ditolak.                     |
| **DILARANG**   | Tidak boleh dilakukan, tanpa pengecualian.                              |
| **DISARANKAN** | Default yang benar; boleh menyimpang jika ada alasan teknis yang jelas. |
| **BOLEH**      | Opsional, sesuai konteks.                                               |

**Urutan prioritas saat aturan bertabrakan:**

1. Instruksi eksplisit user pada task saat ini.
2. Konvensi yang sudah mapan dan konsisten di repo ini.
3. `AGENTS.md` dan dokumen ini (`DESIGN.md`).
4. Default model / pengetahuan umum.

---

## 1. Filosofi Inti

1. **Kode dibaca 10x lebih sering daripada ditulis.** Tulis untuk pembaca berikutnya.
2. **Profesional = membosankan dan bisa ditebak.** Masalah serupa menghasilkan pola serupa.
3. **KISS & YAGNI.** Solusi paling sederhana yang benar menang; jangan bangun abstraksi untuk kebutuhan yang belum ada.
4. **DRY dengan Rule of Three.** Duplikasi 2x masih boleh; duplikasi ke-3 WAJIB diekstrak.
5. **Explicit over implicit & Fail fast.** Validasi di boundary, gagal cepat dengan pesan jelas.
6. **Perubahan minimal.** Sentuh hanya file yang diperlukan task; jangan menyelipkan refactor massal di luar scope.

---

## 2. Standar Global (Lintas Bahasa)

| Aspek                  | Standar                                                                             |
| ---------------------- | ----------------------------------------------------------------------------------- |
| Encoding / Line ending | UTF-8 tanpa BOM · LF (`\n`) · tepat satu newline di akhir file                      |
| Indentasi              | 4 spasi (Python), 2 spasi (JS/TS/JSON/YAML/HTML/CSS/MD), Tab (`Makefile`)           |
| Panjang baris          | 88 (Python), 100 (bahasa lain)                                                      |
| Bahasa artefak         | **Inggris** untuk semua identifier, komentar, commit, error message, dan dok teknis |
| Waktu & tanggal        | ISO 8601 UTC (`2026-12-17T09:30:00Z`); tanggal di nama file: `YYYY-MM-DD`           |
| Versi & Commit         | SemVer 2.0.0 · Conventional Commits 1.0.0 · Keep a Changelog                        |

---

## 3. Struktur Repositori & Folder

- Root repo HANYA untuk file meta/config (`README.md`, `pyproject.toml`, `.gitignore`, `AGENTS.md`, `DESIGN.md`, dst).
- DILARANG folder sampah: `misc/`, `stuff/`, `new/`, `final/`, `backup/`, `test123/`.
- DILARANG circular import. Data, model, dan output generated WAJIB masuk `.gitignore`.

### 3.1 Kanonis: Python (`src`-layout)

```text
project-name/
├── src/project_name/
│   ├── __init__.py
│   ├── __main__.py        # entrypoint: python -m project_name
│   ├── config.py          # konfigurasi terpusat (env dibaca sekali di sini)
│   ├── core/              # logika domain murni, tanpa I/O
│   ├── services/          # orkestrasi use-case (I/O + domain)
│   ├── io/                # baca/tulis file, network, subprocess, db
│   └── utils/             # generik murni lintas domain (opsional)
├── tests/                 # mirror struktur src/
├── docs/adr/              # catatan keputusan arsitektur
├── data/                  # gitignored: raw/ (immutable), interim/, processed/
├── .env.example
├── .editorconfig
├── .gitattributes
├── .gitignore
├── pyproject.toml
├── AGENTS.md
├── DESIGN.md
└── README.md
```

### 3.2 Kanonis: Web (TypeScript)

```text
project-name/
├── src/
│   ├── app/               # routing / entrypoint framework
│   ├── features/          # grouped by feature (components/, hooks/, api.ts, types.ts)
│   ├── shared/            # komponen & util lintas feature
│   └── lib/               # klien eksternal (db, http, storage)
├── tests/
├── public/
├── package.json
└── tsconfig.json          # "strict": true
```

---

## 4. Konvensi Penamaan

- Semua nama dalam **bahasa Inggris**. Deskriptif, bisa diucapkan, bisa di-grep.
- DILARANG singkatan non-standar (yang boleh: `id`, `url`, `api`, `db`, `io`).
- Fungsi = diawali **kata kerja** (`fetch_record`, `write_output`). Class = **kata benda** (hindari `Manager`/`Helper` tanpa konteks domain).
- Boolean = prefix `is_` / `has_` / `can_` / `should_` (hindari nama negatif seperti `is_not_ready`).
- Koleksi = plural (`file_paths`, `items`). Satuan eksplisit di suffix (`_seconds`, `_bytes`, `_utc`, `_path`).

| Elemen              | Python                   | TypeScript / JS                              |
| ------------------- | ------------------------ | -------------------------------------------- |
| File / folder       | `snake_case`             | `kebab-case` (React: `PascalCase.tsx` boleh) |
| Class / type        | `PascalCase`             | `PascalCase`                                 |
| Fungsi / variabel   | `snake_case`             | `camelCase`                                  |
| Konstanta / env var | `UPPER_SNAKE`            | `UPPER_SNAKE`                                |
| Test                | `test_<unit>_<scenario>` | `*.test.ts`                                  |
| Branch git          | `kebab-case`             | `kebab-case`                                 |

---

## 5. Standar per Bahasa

### 5.1 Python

- WAJIB PEP 8, PEP 257 (Google-style docstring), PEP 484 (type hints pada semua fungsi publik beserta return type).
- WAJIB `pathlib.Path`, f-string, `with` context manager, `dataclass` / `pydantic` untuk data terstruktur lintas modul.
- WAJIB guard `if __name__ == "__main__":` untuk script yang bisa dieksekusi.
- DILARANG mutable default arg (`def f(x=[])`), wildcard import (`from x import *`), dan `print()` di kode library.

### 5.2 TypeScript / JavaScript

- WAJIB `strict: true`. DILARANG `any`; gunakan `unknown` + narrowing.
- WAJIB `const` secara default, `===`/`!==`, `async/await`, explicit return type pada fungsi yang di-export.
- Prefer named exports kecuali framework mewajibkan default export.

### 5.3 SQL & Shell

- **SQL:** Keyword UPPERCASE, identifier `snake_case`, WAJIB parameterized query.
- **Shell:** WAJIB `set -euo pipefail`, quote semua variabel (`"$path"`), lolos `shellcheck`.

---

## 6. Arsitektur & Desain Fungsi

- **Layering:** `entrypoint → services → core ← io`. `core/` DILARANG mengimpor `io/`.
- Konfigurasi dibaca **sekali** di `config.py`, lalu dioper sebagai parameter.
- WAJIB guard clause / early return untuk menghindari nesting dalam.
- Magic number WAJIB dijadikan konstanta bernama (`MAX_RETRIES = 3`).

**Guideline ukuran (DISARANKAN — bukan batas kaku):**

- Fungsi idealnya ≤ 50 baris, parameter ≤ 4 (jika lebih, pertimbangkan dataclass), nesting ≤ 3, file ≤ 400 baris.
- _Pengecualian:_ Jangan memecah fungsi secara paksa atau membuat dataclass tak perlu jika justru membuat alur logika lebih sulit diikuti.

---

## 7. Komentar, Dokumentasi, Error Handling & Logging

- **Komentar:** Jelaskan **WHY**, bukan WHAT. Hapus commented-out code. `TODO` wajib berformat `TODO(owner): alasan`.
- **Docstring:** Google style (Python) / TSDoc (TS) pada modul, class, dan fungsi publik. (Opsional untuk `tests/`).
- **Error Handling:**
  - DILARANG menelan error (`except: pass`, `catch {}`).
  - Tangkap exception spesifik; gunakan exception chaining (`raise DomainError(...) from exc`).
  - Pesan error WAJIB actionable (apa yang gagal + input mana).
  - WAJIB timeout pada operasi network/subprocess. Retry hanya untuk error transien dengan exponential backoff & batas maksimum.
- **Logging:** Gunakan `logging` / logger terstruktur (`DEBUG`, `INFO`, `WARNING`, `ERROR`). DILARANG log secret, token, atau PII.

---

## 8. Testing & Quality Gates

- Framework: `pytest` (Python), `vitest`/`jest` (TS). Pola **AAA** (Arrange–Act–Assert).
- Nama test menjelaskan perilaku (mis. `test_parse_raises_on_empty_input`).
- Deterministik: seed random, mock network call, DILARANG `sleep` sebagai sinkronisasi.
- Gunakan `parametrize` untuk variasi input. Bug fix WAJIB disertai regression test.
- Target coverage ≥ 80% pada logika inti; DILARANG test palsu (`assert True`).

**4 Quality Gates:** (1) Formatter tanpa diff, (2) Linter nol error, (3) Type checker nol error, (4) Test suite hijau.

---

## 9. Keamanan

- DILARANG secret di kode, notebook, atau git history. Gunakan env / secret manager.
- Validasi semua input eksternal di boundary.
- `subprocess`: WAJIB list argumen; DILARANG `shell=True` dengan interpolasi string.
- Path dari input eksternal WAJIB di-resolve dan diverifikasi masih di dalam base directory yang diizinkan (anti path traversal).
- Gunakan `tempfile` untuk file sementara. HTTPS saja; DILARANG menonaktifkan verifikasi TLS.

---

## 10. Dependency, Package Manager & Konfigurasi

- Satu manifest per ekosistem (`pyproject.toml` / `package.json`). Commit lockfile.
- WAJIB gunakan package manager yang sesuai lockfile repo (`uv`, `poetry`, `npm`, `pnpm`). DILARANG `pip install` global liar.
- Dev dependency dipisah dari runtime dependency.
- Verifikasi nama package benar-benar ada di registry sebelum digunakan (anti-halusinasi & anti-typosquatting).
- Semua path relatif terhadap satu `BASE_DIR` yang bisa dikonfigurasi.

---

## 11. Git & Commit

- **Conventional Commits:** `feat`, `fix`, `docs`, `refactor`, `test`, `chore`, `perf`, `build`, `ci`.
- Subject ≤ 72 karakter, imperative mood, bahasa Inggris, tanpa titik akhir.
- Commit atomik: satu perubahan logis per commit.
- DILARANG commit: data, model binary, output generated, `.env`, `node_modules/`, `__pycache__/`.

---

## 12. Tooling & Formatting

Tooling standar di root repo (template: Bab 15): `.editorconfig`, `.gitattributes`, `.gitignore`, dan config linter di manifest.

```makefile
setup:   ## install dependencies
lint:    ## run linter + type checker
format:  ## auto-format all code
test:    ## run test suite
```

---

## 13. Lampiran Khusus: Notebook & Pipeline Data (Colab / ML / Media)

> _Berlaku HANYA untuk repositori data science, ML, Colab, atau pipeline pemrosesan media._

### 13.1 Notebook

- Notebook = **orkestrasi + narasi** (< 200 baris idealnya). Logika reusable tinggal di `src/`.
- **Restart & Run All WAJIB berhasil** dari nol tanpa hidden state.
- Urutan cell baku: `Setup (install pinned)` → `Config (BASE_DIR & env)` → `Import src/` → `Run` → `Export`.
- Secret via `userdata` (Colab) / env. DILARANG hardcode `/content/...`.

### 13.2 Pipeline

- Stage baku: **ingest → validate → process → export**.
- WAJIB idempoten & resumable (checkpoint per item; kegagalan di item #57 tidak menghapus hasil item #1–56).
- `data/raw/` immutable. Output final ke `data/processed/` dengan nama file deterministik & slugified (`{source_id}_{variant}_{YYYY-MM-DD}.ext`).
- Untuk output Markdown hasil generasi pipeline, DISARANKAN menyertakan YAML front matter (`source_id`, `model`, `created_utc`).

---

## 14. Definition of Done

- [ ] Struktur folder & penamaan mengikuti `AGENTS.md` / `DESIGN.md`.
- [ ] Quality gates (format, lint, typecheck, test) lolos — atau keterbatasan runtime dilaporkan jujur.
- [ ] Tidak ada placeholder, dead code, `print()` debug, secret, atau absolute path hardcode.
- [ ] `README.md` / `.env.example` / docstring diperbarui jika perilaku berubah.
- [ ] Penyimpangan dari standar (jika ada) dilaporkan secara eksplisit.

---

## 15. Lampiran: Template Wajib

### 15.1 `.editorconfig`

```ini
root = true

[*]
charset = utf-8
end_of_line = lf
insert_final_newline = true
trim_trailing_whitespace = true
indent_style = space
indent_size = 4

[*.{js,ts,jsx,tsx,json,yml,yaml,html,css,md}]
indent_size = 2

[Makefile]
indent_style = tab
```

### 15.2 `.gitattributes`

```text
* text=auto eol=lf
*.png binary
*.jpg binary
*.mp3 binary
*.wav binary
*.bin binary
```

### 15.3 `pyproject.toml` (minimal)

```toml
[project]
name = "project-name"
version = "0.1.0"
requires-python = ">=3.11"
dependencies = []

[project.optional-dependencies]
dev = ["ruff>=0.5", "mypy>=1.10", "pytest>=8"]

[tool.ruff]
line-length = 88
target-version = "py311"

[tool.ruff.lint]
select = ["E", "F", "I", "UP", "B", "SIM"]

[tool.mypy]
strict = true

[tool.pytest.ini_options]
testpaths = ["tests"]
```

### 15.4 Template ADR (`docs/adr/0001-title.md`)

```markdown
# ADR-0001: Decision Title

Status: Accepted | Date: 2026-12-17

## Context

Masalah dan batasan yang memicu keputusan ini.

## Decision

Keputusan yang diambil dalam 1–2 kalimat tegas.

## Consequences

Konsekuensi positif, negatif, dan trade-off.
```
