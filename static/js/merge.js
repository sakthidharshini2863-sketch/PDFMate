
const pdfInput = document.getElementById("pdf-input");
const uploadArea = document.getElementById("upload-area");
const fileList = document.getElementById("file-list");
const selectedSection = document.getElementById("selected-section");
const fileCount = document.getElementById("file-count");
const mergeButton = document.getElementById("merge-button");
const clearButton = document.getElementById("clear-files");
const mergeForm = document.getElementById("merge-form");
const errorMessage = document.getElementById("error-message");

const MAX_SIZE = 25 * 1024 * 1024;

let selectedFiles = [];

function formatSize(bytes) {
    return (bytes / (1024 * 1024)).toFixed(2) + " MB";
}

function showError(message) {
    errorMessage.textContent = message;
    errorMessage.classList.remove("hidden");
}

function clearError() {
    errorMessage.textContent = "";
    errorMessage.classList.add("hidden");
}

function syncInput() {
    const dataTransfer = new DataTransfer();

    selectedFiles.forEach(file => {
        dataTransfer.items.add(file);
    });

    pdfInput.files = dataTransfer.files;
}

function renderFiles() {
    fileList.innerHTML = "";

    selectedFiles.forEach((file, index) => {
        const card = document.createElement("div");

        card.className =
            "flex items-center justify-between gap-4 p-4 border border-gray-200 rounded-xl";

        const details = document.createElement("div");
        details.className = "min-w-0";

        const name = document.createElement("p");
        name.className = "font-semibold text-sm truncate";
        name.textContent = file.name;

        const size = document.createElement("p");
        size.className = "text-xs text-gray-500 mt-1";
        size.textContent = formatSize(file.size);

        const remove = document.createElement("button");
        remove.type = "button";
        remove.className = "text-gray-500 hover:text-red-600 text-sm";
        remove.textContent = "Remove";

        remove.addEventListener("click", () => {
            selectedFiles.splice(index, 1);
            syncInput();
            renderFiles();
        });

        details.append(name, size);
        card.append(details, remove);
        fileList.appendChild(card);
    });

    const totalSize = selectedFiles.reduce(
        (total, file) => total + file.size, 0
    );

    fileCount.textContent =
        `${selectedFiles.length} files · ${formatSize(totalSize)} total`;

    selectedSection.classList.toggle(
        "hidden",
        selectedFiles.length === 0
    );

    mergeButton.disabled = selectedFiles.length < 2;
}

function addFiles(files) {
    clearError();

    for (const file of files) {
        if (
            file.type !== "application/pdf" &&
            !file.name.toLowerCase().endsWith(".pdf")
        ) {
            showError(`${file.name} is not a PDF file.`);
            continue;
        }

        const exists = selectedFiles.some(existing =>
            existing.name === file.name &&
            existing.size === file.size &&
            existing.lastModified === file.lastModified
        );

        if (exists) continue;

        if (file.size === 0) {
            showError(`${file.name} is empty.`);
            continue;
        }

        const currentSize = selectedFiles.reduce(
            (total, item) => total + item.size, 0
        );

        if (currentSize + file.size > MAX_SIZE) {
            showError("Total file size cannot exceed 25 MB.");
            break;
        }

        selectedFiles.push(file);
    }

    syncInput();
    renderFiles();
}

pdfInput.addEventListener("change", event => {
    addFiles(Array.from(event.target.files));
});

clearButton.addEventListener("click", () => {
    selectedFiles = [];
    pdfInput.value = "";

    syncInput();
    clearError();
    renderFiles();
});

uploadArea.addEventListener("click", event => {
    if (event.target.closest("label")) return;
    pdfInput.click();
});

uploadArea.addEventListener("dragover", event => {
    event.preventDefault();
    uploadArea.classList.add("border-black", "bg-gray-50");
});

uploadArea.addEventListener("dragleave", () => {
    uploadArea.classList.remove("border-black", "bg-gray-50");
});

uploadArea.addEventListener("drop", event => {
    event.preventDefault();

    uploadArea.classList.remove("border-black", "bg-gray-50");

    addFiles(Array.from(event.dataTransfer.files));
});

mergeForm.addEventListener("submit", event => {
    if (selectedFiles.length < 2) {
        event.preventDefault();
        showError("Please select at least two PDF files.");
        return;
    }

    syncInput();
});

renderFiles();
