const { PDFDocument } = PDFLib;

const dropZone = document.getElementById("dropZone");
const fileInput = document.getElementById("fileInput");
const browseBtn = document.getElementById("browseBtn");
const fileList = document.getElementById("fileList");
const fileCount = document.getElementById("fileCount");
const clearBtn = document.getElementById("clearBtn");
const mergeBtn = document.getElementById("mergeBtn");
const outputName = document.getElementById("outputName");

let pdfFiles = [];

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function renderList() {
  fileCount.textContent = pdfFiles.length;
  clearBtn.disabled = pdfFiles.length === 0;
  mergeBtn.disabled = pdfFiles.length < 2;

  if (pdfFiles.length === 0) {
    fileList.innerHTML = '<li class="empty-state">No PDF files added yet.</li>';
    return;
  }

  fileList.innerHTML = "";
  pdfFiles.forEach((item, index) => {
    const li = document.createElement("li");
    li.className = "file-item";
    li.innerHTML = `
      <div class="file-info">
        <span class="file-name">${index + 1}. ${item.file.name}</span>
        <span class="file-meta">${item.pages} ${item.pages === 1 ? "page" : "pages"} • ${formatBytes(item.file.size)}</span>
      </div>
      <div class="file-controls">
        <button type="button" class="icon-btn" data-action="up" data-index="${index}" ${index === 0 ? "disabled" : ""} title="Move Up">↑</button>
        <button type="button" class="icon-btn" data-action="down" data-index="${index}" ${index === pdfFiles.length - 1 ? "disabled" : ""} title="Move Down">↓</button>
        <button type="button" class="icon-btn remove" data-action="remove" data-index="${index}" title="Remove">✕</button>
      </div>
    `;
    fileList.appendChild(li);
  });
}

async function addFiles(files) {
  for (const file of files) {
    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
      continue;
    }
    try {
      const buffer = await file.arrayBuffer();
      const doc = await PDFDocument.load(buffer);
      pdfFiles.push({ file, buffer, pages: doc.getPageCount() });
    } catch (err) {
      alert(`Could not load "${file.name}". It may be encrypted or corrupted.`);
      console.error(err);
    }
  }
  renderList();
}

browseBtn.addEventListener("click", () => fileInput.click());
dropZone.addEventListener("click", (e) => {
  if (e.target !== browseBtn) fileInput.click();
});

fileInput.addEventListener("change", (e) => {
  addFiles(e.target.files);
  fileInput.value = "";
});

dropZone.addEventListener("dragover", (e) => {
  e.preventDefault();
  dropZone.classList.add("dragover");
});

dropZone.addEventListener("dragleave", () => {
  dropZone.classList.remove("dragover");
});

dropZone.addEventListener("drop", (e) => {
  e.preventDefault();
  dropZone.classList.remove("dragover");
  addFiles(e.dataTransfer.files);
});

fileList.addEventListener("click", (e) => {
  const btn = e.target.closest("button[data-action]");
  if (!btn) return;
  const index = Number(btn.dataset.index);
  const action = btn.dataset.action;

  if (action === "up" && index > 0) {
    [pdfFiles[index - 1], pdfFiles[index]] = [pdfFiles[index], pdfFiles[index - 1]];
  } else if (action === "down" && index < pdfFiles.length - 1) {
    [pdfFiles[index + 1], pdfFiles[index]] = [pdfFiles[index], pdfFiles[index + 1]];
  } else if (action === "remove") {
    pdfFiles.splice(index, 1);
  }
  renderList();
});

clearBtn.addEventListener("click", () => {
  pdfFiles = [];
  renderList();
});

mergeBtn.addEventListener("click", async () => {
  if (pdfFiles.length < 2) return;
  mergeBtn.disabled = true;
  mergeBtn.textContent = "Merging...";

  try {
    const mergedPdf = await PDFDocument.create();
    for (const item of pdfFiles) {
      const srcDoc = await PDFDocument.load(item.buffer);
      const copiedPages = await mergedPdf.copyPages(srcDoc, srcDoc.getPageIndices());
      copiedPages.forEach((page) => mergedPdf.addPage(page));
    }

    const mergedBytes = await mergedPdf.save();
    const blob = new Blob([mergedBytes], { type: "application/pdf" });
    const url = URL.createObjectURL(blob);

    let fileName = outputName.value.trim() || "merged-document.pdf";
    if (!fileName.toLowerCase().endsWith(".pdf")) fileName += ".pdf";

    const a = document.createElement("a");
    a.href = url;
    a.download = fileName;
    a.click();
    URL.revokeObjectURL(url);
  } catch (err) {
    alert("Failed to merge PDFs. Please check the console for details.");
    console.error(err);
  } finally {
    mergeBtn.disabled = pdfFiles.length < 2;
    mergeBtn.textContent = "Merge & Download PDF";
  }
});

renderList();
