#!/usr/bin/env bash
# Lewati deployment Vercel bila perubahan hanya menyentuh berkas
# dokumentasi/non-tampilan (docs/**, *.md, README di folder mana pun).
# Konvensi Vercel ignoreCommand: exit 0 = build dilewati, exit 1 = build jalan.
# Bila ragu (riwayat git tidak terbaca, daftar kosong), build tetap jalan.

is_doc_file() {
  case "$1" in
    docs/*) return 0 ;;
    *.md) return 0 ;;
    README|*/README|README.*|*/README.*) return 0 ;;
    *) return 1 ;;
  esac
}

# Mode uji: argumen pertama = berkas berisi daftar path (satu per baris).
if [ -n "${1:-}" ]; then
  changed="$(cat "$1")"
else
  base=""
  # SHA deployment sebelumnya (bila Vercel menyediakannya dan ada di clone):
  # mencakup semua perubahan sejak penayangan terakhir.
  if [ -n "${VERCEL_GIT_PREVIOUS_SHA:-}" ] && git cat-file -e "${VERCEL_GIT_PREVIOUS_SHA}^{commit}" 2>/dev/null; then
    base="$VERCEL_GIT_PREVIOUS_SHA"
  elif git rev-parse --verify -q 'HEAD^1' >/dev/null 2>&1; then
    # Untuk merge commit, HEAD^1..HEAD = seluruh isi PR yang digabung.
    base='HEAD^1'
  fi
  if [ -z "$base" ]; then
    echo "Riwayat git tidak terbaca, build tetap jalan."
    exit 1
  fi
  changed="$(git diff --name-only "$base" HEAD 2>/dev/null)"
  if [ $? -ne 0 ]; then
    echo "git diff gagal, build tetap jalan."
    exit 1
  fi
fi

if [ -z "$changed" ]; then
  echo "Tidak ada daftar perubahan, build tetap jalan."
  exit 1
fi

while IFS= read -r f; do
  [ -z "$f" ] && continue
  if ! is_doc_file "$f"; then
    echo "Ada berkas non-dokumentasi berubah: $f -> build jalan."
    exit 1
  fi
done <<EOF
$changed
EOF

echo "Perubahan hanya dokumentasi, deployment dilewati:"
echo "$changed"
exit 0
