const TARGET_FILENAME = 'project_id_modify.ini';
let fileHandle = null; // 供 Android Chrome 直接覆蓋檔案使用

const btnLoad = document.getElementById('btnLoad');
const btnEdit = document.getElementById('btnEdit');
const btnSave = document.getElementById('btnSave');
const btnCreateBlank = document.getElementById('btnCreateBlank');
const idInput = document.getElementById('idInput');
const fileStatus = document.getElementById('fileStatus');
const msgBox = document.getElementById('msgBox');
const fallbackFileInput = document.getElementById('fallbackFileInput');

function showMsg(text, type = 'info') {
  msgBox.textContent = text;
  msgBox.className = `msg ${type}`;
}

// 嚴格驗證：只能是數字、不能空白或換行
function isValidNumberOnly(val) {
  return /^[0-9]+$/.test(val);
}

// 1. 載入檔案
btnLoad.addEventListener('click', async () => {
  msgBox.className = 'msg';
  // 優先嘗試 File System Access API (Android Chrome 支援直接寫回)
  if ('showOpenFilePicker' in window) {
    try {
      const [handle] = await window.showOpenFilePicker({
        types: [{ description: 'INI 設定檔', accept: { 'text/plain': ['.ini'] } }],
        multiple: false
      });
      if (handle.name !== TARGET_FILENAME) {
        showMsg(`檔名錯誤！請選擇 ${TARGET_FILENAME}`, 'error');
        return;
      }
      fileHandle = handle;
      const file = await fileHandle.getFile();
      const content = await file.text();
      onFileLoaded(file.name, content);
    } catch (err) {
      if (err.name !== 'AbortError') {
        fallbackFileInput.click();
      }
    }
  } else {
    // iPhone Safari 走標準檔案選取器
    fileHandle = null;
    fallbackFileInput.value = '';
    fallbackFileInput.click();
  }
});

// iOS / 傳統選取器讀取回呼
fallbackFileInput.addEventListener('change', async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  if (file.name !== TARGET_FILENAME) {
    showMsg(`檔名錯誤！請選擇 ${TARGET_FILENAME}`, 'error');
    return;
  }
  const content = await file.text();
  onFileLoaded(file.name, content);
});

function onFileLoaded(name, rawContent) {
  // 清除讀取時可能夾帶的極端空白，但保留原樣讓使用者看清楚
  const cleanContent = rawContent.replace(/[\r\n]/g, '');
  fileStatus.textContent = `已載入：${name}（目前內容：${cleanContent === '' ? '空白' : cleanContent}）`;
  idInput.value = cleanContent;
  idInput.disabled = true;
  btnEdit.disabled = false;
  btnSave.disabled = true;
  showMsg('檔案載入成功！請按「修改」進行編輯。', 'info');
}

// 2. 修改按鈕
btnEdit.addEventListener('click', () => {
  idInput.disabled = false;
  idInput.focus();
  btnSave.disabled = false;
  showMsg('請輸入純數字（不可包含空白或換行）。', 'info');
});

// 輸入時即時過濾非數字與換行字元
idInput.addEventListener('input', () => {
  idInput.value = idInput.value.replace(/[^0-9]/g, '');
});

// 3. 儲存按鈕
btnSave.addEventListener('click', async () => {
  const newValue = idInput.value;

  if (!isValidNumberOnly(newValue)) {
    showMsg('錯誤：數值只能是純數字，且不能為空白或換行！', 'error');
    return;
  }

  // 若為 Android Chrome 且有取得直接寫入權限，直接原檔覆蓋
  if (fileHandle) {
    try {
      const writable = await fileHandle.createWritable();
      await writable.write(newValue);
      await writable.close();
      finishSave(newValue, true);
      return;
    } catch (err) {
      // 若直接寫入被系統阻擋，自動降級為下載模式
    }
  }

  // iPhone Safari 或降級模式：觸發檔案下載讓使用者存回隨身碟
  triggerDownload(newValue);
  finishSave(newValue, false);
});

function finishSave(val, isDirectWrite) {
  idInput.disabled = true;
  btnSave.disabled = true;
  fileStatus.textContent = `已更新：${TARGET_FILENAME}（最新數值：${val}）`;
  if (isDirectWrite) {
    showMsg('修改完成！已直接覆蓋隨身碟檔案。', 'success');
  } else {
    showMsg('修改完成！請在跳出的選單選擇「儲存到檔案」並覆蓋隨身碟根目錄的舊檔。', 'success');
  }
}

// 產生空白 project_id_modify.ini 供隨身碟沒有該檔案時使用
btnCreateBlank.addEventListener('click', () => {
  triggerDownload('');
  showMsg(`已產生空白的 ${TARGET_FILENAME}，請將其存至隨身碟根目錄後再按「載入」。`, 'info');
});

function triggerDownload(textContent) {
  const blob = new Blob([textContent], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = TARGET_FILENAME;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
