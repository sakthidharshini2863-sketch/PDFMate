
from flask import Flask, render_template, request, send_file
from pypdf import PdfReader, PdfWriter
from pypdf.errors import PdfReadError
from io import BytesIO
import re
import logging

app = Flask(__name__)

MAX_UPLOAD_SIZE = 25 * 1024 * 1024  # 25 MB
MAX_MERGE_FILES = 10

app.config["MAX_CONTENT_LENGTH"] = MAX_UPLOAD_SIZE

logging.basicConfig(level=logging.INFO)


def validate_pdf(file):

    if not file or not file.filename:
        raise ValueError("Please select a PDF file.")

    if not file.filename.lower().endswith(".pdf"):
        raise ValueError("Only PDF files are allowed.")

    # Read and validate the PDF
    pdf = PdfReader(file.stream, strict=True)

    if pdf.is_encrypted:
        raise ValueError(
            "Password-protected PDFs are not supported."
        )

    if len(pdf.pages) == 0:
        raise ValueError("The PDF contains no pages.")

    return pdf


def parse_page_ranges(page_ranges, total_pages):

    selected_pages = set()

    parts = page_ranges.split(",")

    if not parts or not page_ranges.strip():
        raise ValueError("Please enter page numbers.")

    for part in parts:

        part = part.strip()

        # Single page: 5
        if re.fullmatch(r"\d+", part):

            start = end = int(part)

        # Page range: 1-5
        elif re.fullmatch(r"\d+\s*-\s*\d+", part):

            start, end = map(
                int,
                re.split(r"\s*-\s*", part)
            )

        else:
            raise ValueError(
                f"Invalid page range: {part}"
            )

        # Validate page numbers
        if start < 1 or end < 1:
            raise ValueError(
                "Page numbers must start from 1."
            )

        if start > end:
            raise ValueError(
                "Invalid range. Starting page cannot exceed ending page."
            )

        if end > total_pages:
            raise ValueError(
                f"This PDF contains only {total_pages} pages."
            )

        selected_pages.update(range(start, end + 1))

    return sorted(selected_pages)

@app.route("/")
def home():

    return render_template("index.html")

@app.route("/merge", methods=["GET", "POST"])
def merge_pdf():

    if request.method == "GET":
        return render_template("merge.html")

    files = request.files.getlist("pdf_files")

    # Check file count
    if len(files) < 2:
        return "Please select at least two PDF files.", 400

    if len(files) > MAX_MERGE_FILES:
        return f"You can merge a maximum of {MAX_MERGE_FILES} files.", 400

    writer = PdfWriter()

    try:

        for file in files:

            # Validate each PDF
            pdf = validate_pdf(file)

            # Add PDF pages to the writer
            writer.append(pdf)

        # Create output in memory
        output = BytesIO()

        writer.write(output)

        output.seek(0)

        app.logger.info(
            "Successfully merged %s PDF files.",
            len(files)
        )

        return send_file(
            output,
            as_attachment=True,
            download_name="merged.pdf",
            mimetype="application/pdf"
        )

    except ValueError as error:

        return str(error), 400

    except (PdfReadError, OSError, EOFError):

        app.logger.exception("PDF merge failed")

        return (
            "Unable to merge these PDFs. "
            "Please check that your files are valid.",
            400
        )

    except Exception:

        app.logger.exception("Unexpected merge error")

        return "Something went wrong while merging PDFs.", 500

    finally:

        writer.close()

@app.route("/split", methods=["GET", "POST"])
def split_pdf():

    if request.method == "GET":
        return render_template("split.html")

    file = request.files.get("pdf_file")

    page_ranges = request.form.get(
        "page_ranges", ""
    ).strip()

    try:

        # Validate uploaded PDF
        pdf = validate_pdf(file)

        total_pages = len(pdf.pages)

        # Parse selected page ranges
        selected_pages = parse_page_ranges(
            page_ranges,
            total_pages
        )

        writer = PdfWriter()

        try:

            # Extract selected pages
            for page_number in selected_pages:

                writer.add_page(
                    pdf.pages[page_number - 1]
                )

            # Generate output in memory
            output = BytesIO()

            writer.write(output)

            output.seek(0)

            app.logger.info(
                "Successfully extracted %s pages.",
                len(selected_pages)
            )

            return send_file(
                output,
                as_attachment=True,
                download_name="split.pdf",
                mimetype="application/pdf"
            )

        finally:

            writer.close()

    except ValueError as error:

        return str(error), 400

    except (PdfReadError, OSError, EOFError):

        app.logger.exception("PDF split failed")

        return (
            "Unable to split this PDF. "
            "Please check that your file is valid.",
            400
        )

    except Exception:

        app.logger.exception("Unexpected split error")

        return "Something went wrong while splitting the PDF.", 500

@app.errorhandler(413)
def file_too_large(error):

    return (
        "Upload size exceeded. Maximum allowed size is 25 MB.",
        413
    )

if __name__ == "__main__":

    app.run(
        host="127.0.0.1",
        port=5000,
        debug=True
    )
