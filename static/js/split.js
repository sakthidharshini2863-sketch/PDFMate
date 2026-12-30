
const pdfInput = document.getElementById("pdf-input");
const uploadArea = document.getElementById("upload-area");
const fileSection = document.getElementById("file-section");
const fileName = document.getElementById("file-name");
const fileSize = document.getElementById("file-size");
const removeButton = document.getElementById("remove-file");
const pageRanges = document.getElementById("page-ranges");
const splitButton = document.getElementById("split-button");
const splitForm = document.getElementById("split-form");
const errorMessage = document.getElementById("error-message");

const MAX_SIZE = 25 * 1024 * 1024;

let selectedFile = null;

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

function updateInput() {
    const dataTransfer = new DataTransfer();

    if (selectedFile) {
        dataTransfer.items.add(selectedFile);
    }

    pdfInput.files = dataTransfer.files;
}

function updateButton() {
    splitButton.disabled = !(
        selectedFile &&
        pageRanges.value.trim()
    );
}

function renderFile() {
    if (selectedFile) {
        fileName.textContent = selectedFile.name;
        fileSize.textContent = formatSize(selectedFile.size);
        fileSection.classList.remove("hidden");
    } else {
        fileSection.classList.add("hidden");
    }

    updateInput();
    updateButton();
}

function selectFile(file) {
    clearError();

    if (!file) return;

    const isPDF =
        file.type === "application/pdf" ||
        file.name.toLowerCase().endsWith(".pdf");

    if (!isPDF) {
        showError("Please select a valid PDF file.");
        return;
    }

    if (file.size === 0) {
        showError("The selected PDF is empty.");
        return;
    }

    if (file.size > MAX_SIZE) {
        showError("File size cannot exceed 25 MB.");
        return;
    }

    selectedFile = file;
    renderFile();
}

pdfInput.addEventListener("change", (event) => {
    const file = event.target.files[0];
    selectFile(file);
});

uploadArea.addEventListener("click", (event) => {
    if (event.target.closest("label")) return;
    pdfInput.click();
});

uploadArea.addEventListener("dragover", (event) => {
    event.preventDefault();
    uploadArea.classList.add("border-black", "bg-gray-50");
});

uploadArea.addEventListener("dragleave", () => {
    uploadArea.classList.remove("border-black", "bg-gray-50");
});

uploadArea.addEventListener("drop", (event) => {
    event.preventDefault();

    uploadArea.classList.remove("border-black", "bg-gray-50");

    const file = event.dataTransfer.files[0];
    selectFile(file);
});

removeButton.addEventListener("click", () => {
    selectedFile = null;
    pdfInput.value = "";
    pageRanges.value = "";

    clearError();
    renderFile();
});

pageRanges.addEventListener("input", () => {
    clearError();
    updateButton();
});

splitForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    if (!selectedFile || !pageRanges.value.trim()) {
        showError("Please select a PDF file and enter page numbers.");
        return;
    }

    updateInput();
    clearError();

    splitButton.disabled = true;
    splitButton.textContent = "Processing PDF...";

    try {
        const formData = new FormData(splitForm);

        const response = await fetch("/split", {
            method: "POST",
            body: formData
        });

        if (!response.ok) {
            const message = await response.text();
            throw new Error(message);
        }

        const blob = await response.blob();

        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");

        link.href = url;
        link.download = "split.pdf";

        document.body.appendChild(link);
        link.click();
        link.remove();

        setTimeout(() => {
            URL.revokeObjectURL(url);
        }, 1000);

    } catch (error) {
        showError(error.message || "Unable to split the PDF.");
    } finally {
        splitButton.disabled = false;
        splitButton.textContent = "Split PDF";
        updateButton();
    }
});

renderFile();
