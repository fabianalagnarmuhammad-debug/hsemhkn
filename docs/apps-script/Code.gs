/**
 * Pintu data hsemhkn — Google Sheets + Drive (Tahap 0)
 *
 * Cara pasang: ikuti README.md di folder ini.
 *
 * Keamanan: setiap permintaan wajib membawa kunci rahasia yang sama
 * dengan Script Properties "HSE_SECRET". Kunci itu dibuat sendiri
 * oleh Admin HSE (teks panjang acak) dan TIDAK ditulis di berkas
 * ini. Bila kunci bocor, ganti nilai HSE_SECRET lalu perbarui
 * kuncinya di Kontrol Pengguna hsemhkn.
 *
 * Permintaan (POST, JSON):
 *   { key, action: "ping" }
 *   { key, action: "read",   tab }
 *   { key, action: "append", tab, row: { kolom: nilai, ... } }
 *   { key, action: "upsert", tab, row: { id, ... } }
 *   { key, action: "upload", file: { name, mimeType, base64, folder } }
 *   { key, action: "tps_submit", rows: [...], paraf: { name, mimeType, base64 } }
 *     (Tahap 1: kiriman TPS publik; hanya menambah baris
 *     kiriman_tps berstatus "menunggu" + unggah paraf ke Drive
 *     folder logbook; id yang sama tidak digandakan)
 *   { key, action: "tps_list" }
 *     (panel Admin kiriman TPS lewat pintu server; hanya membaca
 *     tab kiriman_tps)
 *   { key, action: "tps_update", id, status, catatan_penolakan }
 *     (panel Admin; hanya mengubah kolom status,
 *     catatan_penolakan, dan diubah_pada satu baris kiriman_tps;
 *     status hanya "diterima" atau "ditolak")
 *   { key, action: "tab_list", tab }
 *   { key, action: "tab_upsert", tab, rows: [{ id, ... }, ...] }
 *   { key, action: "tab_delete", tab, id }
 *   { key, action: "tab_upload", file: { name, mimeType, base64, folder } }
 *   { key, action: "tab_download", fileId }
 *     (aksi generik migrasi modul per modul lewat pintu server
 *     aplikasi; tab dan folder dibatasi daftar putih TAB_WHITELIST
 *     dan FOLDER_WHITELIST di bawah — 35 tab dan 14 subfolder —
 *     sehingga modul berikutnya cukup menambah
 *     daftar putih kolom di endpoint server aplikasi, tanpa
 *     Deploy Apps Script lagi selama tab/foldernya sudah ada di
 *     daftar putih ini. tab_download hanya melayani berkas
 *     di dalam folder utama DRIVE_ROOT_FOLDER.)
 *
 * Balasan selalu JSON: { ok: true, data: ... } atau
 * { ok: false, error: "..." }.
 */

var DRIVE_ROOT_FOLDER = 'MHKN HSE';

function doGet(e) {
  var key = (e && e.parameter && e.parameter.key) || '';
  if (!isValidKey_(key)) return jsonOut_({ ok: false, error: 'Kunci tidak valid.' });
  return jsonOut_({ ok: true, data: { spreadsheetName: getSpreadsheet_().getName() } });
}

function doPost(e) {
  try {
    var payload = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (!isValidKey_(payload.key)) {
      return jsonOut_({ ok: false, error: 'Kunci tidak valid.' });
    }
    switch (payload.action) {
      case 'ping':
        return jsonOut_({ ok: true, data: { spreadsheetName: getSpreadsheet_().getName() } });
      case 'read':
        return jsonOut_({ ok: true, data: readRows_(payload.tab) });
      case 'append':
        appendRow_(payload.tab, payload.row || {});
        return jsonOut_({ ok: true, data: { appended: true } });
      case 'upsert':
        upsertRow_(payload.tab, payload.row || {});
        return jsonOut_({ ok: true, data: { upserted: true } });
      case 'upload':
        return jsonOut_({ ok: true, data: uploadFile_(payload.file || {}) });
      case 'tps_submit':
        return jsonOut_({ ok: true, data: submitTps_(payload.rows || [], payload.paraf || null) });
      case 'tps_list':
        return jsonOut_({ ok: true, data: readRows_('kiriman_tps') });
      case 'tps_update':
        return jsonOut_({ ok: true, data: updateTpsStatus_(payload) });
      case 'tab_list':
        return jsonOut_({ ok: true, data: readRows_(requireWhitelistedTab_(payload.tab)) });
      case 'tab_upsert':
        return jsonOut_({ ok: true, data: upsertRowsBatch_(payload.tab, payload.rows) });
      case 'tab_delete':
        return jsonOut_({ ok: true, data: deleteRowById_(payload.tab, payload.id) });
      case 'tab_upload':
        return jsonOut_({ ok: true, data: uploadWhitelistedFile_(payload.file || {}) });
      case 'tab_download':
        return jsonOut_({ ok: true, data: downloadDriveFile_(payload.fileId) });
      default:
        return jsonOut_({ ok: false, error: 'Aksi tidak dikenal: ' + payload.action });
    }
  } catch (err) {
    return jsonOut_({ ok: false, error: String(err && err.message ? err.message : err) });
  }
}

function isValidKey_(key) {
  var expected = PropertiesService.getScriptProperties().getProperty('HSE_SECRET');
  return !!expected && !!key && key === expected;
}

function getSpreadsheet_() {
  var id = PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID');
  return id ? SpreadsheetApp.openById(id) : SpreadsheetApp.getActiveSpreadsheet();
}

function getOrCreateSheet_(tab) {
  if (!tab || typeof tab !== 'string') throw new Error('Nama tab wajib diisi.');
  var ss = getSpreadsheet_();
  var sheet = ss.getSheetByName(tab);
  if (!sheet) sheet = ss.insertSheet(tab);
  return sheet;
}

function readRows_(tab) {
  var sheet = getOrCreateSheet_(tab);
  var values = sheet.getDataRange().getValues();
  if (values.length < 2) return [];
  var headers = values[0].map(String);
  var rows = [];
  for (var r = 1; r < values.length; r++) {
    var row = {};
    var empty = true;
    for (var c = 0; c < headers.length; c++) {
      var value = values[r][c];
      if (value !== '' && value !== null && value !== undefined) empty = false;
      row[headers[c]] = value instanceof Date ? value.toISOString() : String(value);
    }
    if (!empty) rows.push(row);
  }
  return rows;
}

function ensureHeaders_(sheet, row) {
  var keys = Object.keys(row);
  var lastCol = Math.max(sheet.getLastColumn(), 1);
  var existing = sheet.getLastRow() >= 1 ? sheet.getRange(1, 1, 1, lastCol).getValues()[0].map(String) : [];
  var headers = existing.filter(function (h) { return h !== ''; });
  keys.forEach(function (k) {
    if (headers.indexOf(k) === -1) headers.push(k);
  });
  if (headers.length === 0) headers = ['id'];
  sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
  return headers;
}

function rowToValues_(headers, row) {
  return headers.map(function (h) {
    var v = row[h];
    return v === undefined || v === null ? '' : v;
  });
}

function appendRow_(tab, row) {
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    var sheet = getOrCreateSheet_(tab);
    var headers = ensureHeaders_(sheet, row);
    sheet.appendRow(rowToValues_(headers, row));
  } finally {
    lock.releaseLock();
  }
}

function upsertRow_(tab, row) {
  if (!row.id) throw new Error('Baris wajib punya kolom id untuk upsert.');
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    var sheet = getOrCreateSheet_(tab);
    var headers = ensureHeaders_(sheet, row);
    var idCol = headers.indexOf('id') + 1;
    var values = sheet.getDataRange().getValues();
    for (var r = 1; r < values.length; r++) {
      if (String(values[r][idCol - 1]) === String(row.id)) {
        sheet.getRange(r + 1, 1, 1, headers.length).setValues([rowToValues_(headers, row)]);
        return;
      }
    }
    sheet.appendRow(rowToValues_(headers, row));
  } finally {
    lock.releaseLock();
  }
}

function getOrCreateFolder_(path) {
  var parts = String(path || '').split('/').filter(function (p) { return p.trim() !== ''; });
  var folder = DriveApp.getRootFolder();
  var root = folder.getFoldersByName(DRIVE_ROOT_FOLDER);
  folder = root.hasNext() ? root.next() : folder.createFolder(DRIVE_ROOT_FOLDER);
  parts.forEach(function (part) {
    var found = folder.getFoldersByName(part);
    folder = found.hasNext() ? found.next() : folder.createFolder(part);
  });
  return folder;
}

function uploadFile_(file) {
  if (!file.name || !file.base64) throw new Error('Berkas wajib punya nama dan isi base64.');
  var folder = getOrCreateFolder_(file.folder || 'Lainnya');
  var bytes = Utilities.base64Decode(file.base64);
  var blob = Utilities.newBlob(bytes, file.mimeType || 'application/octet-stream', file.name);
  var created = folder.createFile(blob);
  return { fileId: created.getId(), url: created.getUrl() };
}

function submitTps_(rows, paraf) {
  if (!Array.isArray(rows) || rows.length === 0) {
    throw new Error('Kiriman TPS tidak berisi baris.');
  }
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    var parafFileId = '';
    var parafUrl = '';
    if (paraf && paraf.base64) {
      var uploaded = uploadFile_({
        name: paraf.name || 'paraf-tps.png',
        mimeType: paraf.mimeType || 'image/png',
        base64: paraf.base64,
        folder: 'logbook',
      });
      parafFileId = uploaded.fileId;
      parafUrl = uploaded.url;
    }
    var sheet = getOrCreateSheet_('kiriman_tps');
    var firstRow = rows[0] || {};
    var headers = ensureHeaders_(sheet, firstRow);
    var idCol = headers.indexOf('id') + 1;
    var existingIds = {};
    var values = sheet.getDataRange().getValues();
    for (var r = 1; r < values.length; r++) {
      existingIds[String(values[r][idCol - 1])] = true;
    }
    var appended = 0;
    var skipped = 0;
    rows.forEach(function (row) {
      var id = String(row.id || '');
      if (!id || existingIds[id]) {
        skipped++;
        return;
      }
      var clean = {};
      headers.forEach(function (h) {
        clean[h] = row[h] === undefined || row[h] === null ? '' : row[h];
      });
      clean.status = 'menunggu';
      if (parafFileId) clean.foto_drive_id = parafFileId;
      sheet.appendRow(rowToValues_(headers, clean));
      existingIds[id] = true;
      appended++;
    });
    return { appended: appended, skipped: skipped, parafFileId: parafFileId, parafUrl: parafUrl };
  } finally {
    lock.releaseLock();
  }
}

function updateTpsStatus_(payload) {
  var id = String((payload && payload.id) || '');
  var status = String((payload && payload.status) || '');
  var catatan = String((payload && payload.catatan_penolakan) || '').slice(0, 1000);
  if (!id) throw new Error('Id kiriman TPS wajib diisi.');
  if (status !== 'diterima' && status !== 'ditolak') {
    throw new Error('Status kiriman TPS hanya boleh diterima atau ditolak.');
  }
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    var sheet = getOrCreateSheet_('kiriman_tps');
    var headers = ensureHeaders_(sheet, { id: id, catatan_penolakan: '' });
    var idCol = headers.indexOf('id') + 1;
    var statusCol = headers.indexOf('status') + 1;
    var catatanCol = headers.indexOf('catatan_penolakan') + 1;
    var diubahCol = headers.indexOf('diubah_pada') + 1;
    if (statusCol < 1) throw new Error('Kolom status tidak ada di tab kiriman_tps.');
    var values = sheet.getDataRange().getValues();
    for (var r = 1; r < values.length; r++) {
      if (String(values[r][idCol - 1]) === id) {
        sheet.getRange(r + 1, statusCol).setValue(status);
        if (catatanCol >= 1) {
          sheet.getRange(r + 1, catatanCol).setValue(status === 'ditolak' ? catatan : '');
        }
        if (diubahCol >= 1) {
          sheet.getRange(r + 1, diubahCol).setValue(new Date().toISOString());
        }
        return { updated: true, id: id, status: status };
      }
    }
    throw new Error('Kiriman TPS tidak ditemukan: ' + id);
  } finally {
    lock.releaseLock();
  }
}

/**
 * Daftar putih tab dan folder untuk aksi generik tab_*.
 * Isinya 35 tab dan 14 subfolder (21 tab + 8 subfolder rencana
 * Tahap 0, ditambah 12 tab + 6 subfolder modul lain: peminjaman,
 * izin kerja, proteksi lain, kedaruratan, arsip, record
 * lainnya), supaya seluruh modul program migrasi tercakup dan
 * Apps Script tidak perlu di-Deploy ulang per modul selama
 * tab/foldernya sudah ada di sini. Daftar
 * putih kolom per modul ditegakkan di endpoint server aplikasi
 * (api/sheets-data.ts), satu-satunya pemanggil aksi ini selain
 * pemegang kunci.
 */
var TAB_WHITELIST = [
  'insiden',
  'ronde',
  'ronde_temuan',
  'ceklis_apar',
  'ceklis_hydrant',
  'pengujian_hydrant',
  'ceklis_p3k',
  'ceklis_k3',
  'ceklis_lainnya',
  'tenant_hasil',
  'tenant_temuan',
  'logbook_b3',
  'sampah_domestik',
  'kiriman_tps',
  'hsi_jawaban',
  'hva_peristiwa',
  'fsra',
  'komite_k3',
  'antrean_verifikator',
  'pengaturan',
  'inventaris',
  'peminjaman_apd',
  'izin_kerja',
  'tangga_darurat',
  'emergency_call_lift',
  'mcfa',
  'berita_acara_hydrant',
  'pengujian_siamese',
  'simulasi_kebakaran',
  'pasca_bencana',
  'disaster_drill',
  'arsip_dokumen',
  'record_lainnya',
  'monitoring_mcu',
  'jadwal_pelatihan',
  'jadwal_pengujian',
];

var FOLDER_WHITELIST = [
  'ronde',
  'insiden',
  'tenant',
  'ceklis',
  'logbook',
  'komite-k3',
  'tanda-tangan',
  'dokumen-final',
  'peminjaman',
  'izin-kerja',
  'proteksi-lain',
  'kedaruratan',
  'arsip',
  'record-lainnya',
];

function requireWhitelistedTab_(tab) {
  var name = String(tab || '');
  if (TAB_WHITELIST.indexOf(name) === -1) {
    throw new Error('Tab tidak ada dalam daftar putih: ' + name);
  }
  return name;
}

/** Upsert banyak baris sekaligus berdasarkan kolom id (maks 500). */
function upsertRowsBatch_(tab, rows) {
  var name = requireWhitelistedTab_(tab);
  if (!Array.isArray(rows) || rows.length === 0) {
    throw new Error('Baris wajib diisi untuk tab_upsert.');
  }
  if (rows.length > 500) {
    throw new Error('tab_upsert maksimal 500 baris per permintaan.');
  }
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    var sheet = getOrCreateSheet_(name);
    var merged = {};
    rows.forEach(function (row) {
      if (!row || !row.id) throw new Error('Setiap baris wajib punya kolom id.');
      Object.keys(row).forEach(function (k) { merged[k] = ''; });
    });
    var headers = ensureHeaders_(sheet, merged);
    var idCol = headers.indexOf('id') + 1;
    var values = sheet.getDataRange().getValues();
    var rowIndexById = {};
    for (var r = 1; r < values.length; r++) {
      rowIndexById[String(values[r][idCol - 1])] = r + 1;
    }
    var appended = 0;
    var updated = 0;
    rows.forEach(function (row) {
      var id = String(row.id);
      var existingRow = rowIndexById[id];
      if (existingRow) {
        sheet.getRange(existingRow, 1, 1, headers.length).setValues([rowToValues_(headers, row)]);
        updated++;
      } else {
        sheet.appendRow(rowToValues_(headers, row));
        rowIndexById[id] = sheet.getLastRow();
        appended++;
      }
    });
    return { appended: appended, updated: updated };
  } finally {
    lock.releaseLock();
  }
}

/** Hapus satu baris berdasarkan kolom id. */
function deleteRowById_(tab, id) {
  var name = requireWhitelistedTab_(tab);
  var targetId = String(id || '');
  if (!targetId) throw new Error('Id wajib diisi untuk tab_delete.');
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    var sheet = getOrCreateSheet_(name);
    var values = sheet.getDataRange().getValues();
    if (values.length < 2) return { deleted: false, id: targetId };
    var headers = values[0].map(String);
    var idCol = headers.indexOf('id');
    if (idCol === -1) throw new Error('Kolom id tidak ada di tab ' + name + '.');
    for (var r = 1; r < values.length; r++) {
      if (String(values[r][idCol]) === targetId) {
        sheet.deleteRow(r + 1);
        return { deleted: true, id: targetId };
      }
    }
    return { deleted: false, id: targetId };
  } finally {
    lock.releaseLock();
  }
}

/** Unggah berkas hanya ke subfolder daftar putih di folder utama. */
function uploadWhitelistedFile_(file) {
  var folder = String((file && file.folder) || '');
  if (FOLDER_WHITELIST.indexOf(folder) === -1) {
    throw new Error('Folder tidak ada dalam daftar putih: ' + folder);
  }
  return uploadFile_(file);
}

function isInsideRootFolder_(file) {
  var parents = file.getParents();
  var guard = 0;
  while (parents.hasNext() && guard < 10) {
    var parent = parents.next();
    if (parent.getName() === DRIVE_ROOT_FOLDER) return true;
    parents = parent.getParents();
    guard++;
  }
  return false;
}

/**
 * Unduh berkas Drive sebagai base64, hanya bila berkas berada di
 * dalam folder utama DRIVE_ROOT_FOLDER (mis. paraf logbook).
 */
function downloadDriveFile_(fileId) {
  var id = String(fileId || '');
  if (!id) throw new Error('fileId wajib diisi untuk tab_download.');
  var file = DriveApp.getFileById(id);
  if (!isInsideRootFolder_(file)) {
    throw new Error('Berkas di luar folder ' + DRIVE_ROOT_FOLDER + ' tidak dilayani.');
  }
  var blob = file.getBlob();
  var bytes = blob.getBytes();
  if (bytes.length > 5 * 1024 * 1024) {
    throw new Error('Berkas terlalu besar untuk diunduh lewat pintu data.');
  }
  return {
    fileId: id,
    name: file.getName(),
    mimeType: blob.getContentType(),
    base64: Utilities.base64Encode(bytes),
  };
}

function jsonOut_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON
  );
}

