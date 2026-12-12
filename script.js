const API_URL = "http://127.0.0.1:8000";
console.log(API_URL)
let editingRoll = null
let isEditMode = false;


const ENDPOINTS = {
    list: "/Library/book-list",
    create: "/Library/book-create",
    update: "/Library/book-update/",
    delete: "/Library/book-delete/"
};

const bookModal = new bootstrap.Modal(
    document.getElementById("bookModal")
);



// ========================================
// COMMON HELPER FUNCTIONS
// ========================================

// Escape HTML to prevent HTML injection in table values
function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[char]);
}


// Display success/error messages
function showMessage(message, type = "success") {

    document.getElementById("alertMessage").innerHTML = `
        <div class="alert alert-${type} alert-dismissible fade show"
             role="alert">

            ${escapeHTML(message)}

            <button type="button"
                    class="btn-close"
                    data-bs-dismiss="alert">
            </button>

        </div>
    `;

}

// API request helper
async function apiRequest(url, options = {}) {

    const response = await fetch(`${API_URL}${url}`, {
        ...options,
        headers: {
            "Content-Type": "application/json",
            ...options.headers
        }
    });

    const text = await response.text();

    let result = {};

    try {
        result = text ? JSON.parse(text) : {};
    } catch {
        result = { detail: text };
    }

    if (!response.ok) {
        throw {
            status: response.status,
            data: result
        };
    }

    return result;
}

// Get error message from FastAPI
function getErrorMessage(error) {

    const data = error.data || {};

    if (Array.isArray(data.detail)) {
        return data.detail
            .map(item => `${item.loc?.at(-1) || "Field"}: ${item.msg}`)
            .join(", ");
    }

    if (typeof data.detail === "string") {
        return data.detail;
    }

    return data.message || "Something went wrong!";
}


// ========================================
// LOAD ALL BOOKS
// ========================================

async function loadBooks() {

    const table = document.getElementById("bookTable");

    table.innerHTML = `
        <tr>
            <td colspan="8" class="text-center">
                Loading books...
            </td>
        </tr>
    `;

    try {

        const result = await apiRequest(ENDPOINTS.list);

        // Supports either a direct array or {data: [...]}
        const books = Array.isArray(result)
            ? result
            : result.data;

        if (!Array.isArray(books)) {
            throw new Error("Invalid book list response structure");
        }

        if (books.length === 0) {

            table.innerHTML = `
                <tr>
                    <td colspan="8" class="text-center">
                        No books found.
                    </td>
                </tr>
            `;

            return;
        }

        let rows = "";

        books.forEach(book => {

            rows += `
                <tr>
                    <td>${escapeHTML(book.id)}</td>
                    <td>${escapeHTML(book.isbn)}</td>
                    <td>${escapeHTML(book.name)}</td>
                    <td>${escapeHTML(book.author)}</td>
                    <td>${escapeHTML(book.category)}</td>
                    <td>${escapeHTML(book.quantity)}</td>
                    <td>${escapeHTML(book.price)}</td>

                    <td>
                        <button class="btn btn-warning btn-sm edit-btn"
                                data-isbn="${escapeHTML(book.isbn)}">
                            Edit
                        </button>

                        <button class="btn btn-danger btn-sm delete-btn"
                                data-isbn="${escapeHTML(book.isbn)}">
                            Delete
                        </button>
                    </td>
                </tr>
            `;

        });

        table.innerHTML = rows;

    } catch (error) {

        console.error("Load Books Error:", error);

        table.innerHTML = `
            <tr>
                <td colspan="6" class="text-center text-danger">
                    Failed to load books.
                </td>
            </tr>
        `;

        showMessage(getErrorMessage(error), "danger");

    }

}

// ========================================
// CLEAR FORM AND VALIDATION ERRORS
// ========================================

function clearValidation() {

    const fields = ["isbn", "title", "author", "category","quantity", "price"];

    fields.forEach(field => {

        const input = document.getElementById(field);
        console.log(input);
        
        input.classList.remove("is-invalid", "is-valid");

        document.getElementById(field + "Error").textContent = "";

    });

}


function setFieldError(field, message) {

    const input = document.getElementById(field);
    const error = document.getElementById(field + "Error");

    if (!input || !error) return;

    input.classList.add("is-invalid");
    input.classList.remove("is-valid");

    error.textContent = message;

}

// ========================================
// CLIENT-SIDE VALIDATION
// ========================================

function validateBook() {

    clearValidation();

    let valid = true;

    const isbn = document.getElementById("isbn").value.trim();
    const title = document.getElementById("title").value.trim();
    const author = document.getElementById("author").value.trim();
    const price = document.getElementById("price").value;

    if (!isEditMode && !isbn) {
        setFieldError("isbn", "ISBN is required.");
        valid = false;
    }

    if (!title) {
        setFieldError("title", "Book title is required.");
        valid = false;
    }

    if (!author) {
        setFieldError("author", "Author is required.");
        valid = false;
    }

    if (price === "" || !Number.isFinite(Number(price)) || Number(price) <= 0) {
        setFieldError("price", "Price must be greater than zero.");
        valid = false;
    }

    return valid;
}


// ========================================
// OPEN ADD BOOK MODAL
// ========================================

function openAddModal() {

    isEditMode = false;

    document.getElementById("bookForm").reset();

    document.getElementById("modalTitle").textContent = "Add New Book";

    document.getElementById("saveButton").textContent = "Save Book";

    document.getElementById("isbn").disabled = false;

    document.getElementById("editIsbn").value = "";

    clearValidation();

    bookModal.show();
    console.log("I am here")
}

// ========================================
// OPEN EDIT BOOK MODAL
// ========================================

async function openEditModal(isbn) {

    try {

        // Find the selected book from the API
        const result = await apiRequest(ENDPOINTS.list);

        const books = Array.isArray(result) ? result : result.data;

        const book = books.find(item => String(item.isbn) === String(isbn));

        if (!book) {
            showMessage("Book not found.", "danger");
            return;
        }

        isEditMode = true;

        document.getElementById("bookForm").reset();

        document.getElementById("modalTitle").textContent = "Update Book";

        document.getElementById("saveButton").textContent = "Update Book";

        document.getElementById("isbn").value = book.isbn;

        // Keep ISBN unchanged during update
        document.getElementById("isbn").disabled = true;

        document.getElementById("editIsbn").value = book.isbn;

        document.getElementById("title").value = book.name;
        document.getElementById("author").value = book.author;
        document.getElementById("quantity").value = book.quantity;
        document.getElementById("category").value = book.category;
        document.getElementById("price").value = book.price;

        clearValidation();

        bookModal.show();

    } catch (error) {

        console.error("Edit Book Error:", error);

        showMessage(getErrorMessage(error), "danger");

    }

}

// ========================================
// SAVE BOOK - CREATE / UPDATE
// ========================================

document.getElementById("bookForm").addEventListener("submit", async function(event) {

    event.preventDefault();

    if (!validateBook()) {
        return;
    }

    const isbn = document.getElementById("isbn").value.trim();

    const bookData = {
        name: document.getElementById("title").value.trim(),
        author: document.getElementById("author").value.trim(),
        category: document.getElementById("category").value.trim(),
        quantity: Number(document.getElementById("quantity").value),
        price: Number(document.getElementById("price").value)
    };

    let url;
    let method;

    if (isEditMode) {

        const editIsbn = document.getElementById("editIsbn").value;

        url = ENDPOINTS.update + encodeURIComponent(editIsbn);
        method = "PATCH";

    } else {

        bookData.isbn = isbn;

        url = ENDPOINTS.create;
        method = "POST";

    }

    const saveButton = document.getElementById("saveButton");

    saveButton.disabled = true;
    saveButton.textContent = "Processing...";

    try {

        const result = await apiRequest(url, {
            method: method,
            body: JSON.stringify(bookData)
        });

        bookModal.hide();

        showMessage(
            result.message || (isEditMode
                ? "Book updated successfully!"
                : "Book created successfully!")
        );

        await loadBooks();

    } catch (error) {

        console.error("Save Book Error:", error);

        // Display FastAPI 422 field validation errors
        if (error.status === 422 && Array.isArray(error.data?.detail)) {

            error.data.detail.forEach(item => {

                const field = item.loc?.at(-1);

                if (["isbn", "title", "author", "price"].includes(field)) {
                    setFieldError(field, item.msg);
                }

            });

        }

        showMessage(getErrorMessage(error), "danger");

    } finally {

        saveButton.disabled = false;
        saveButton.textContent = isEditMode ? "Update Book" : "Save Book";

    }

});

// ========================================
// DELETE BOOK WITH CONFIRMATION
// ========================================

async function deleteBook(isbn) {

    const confirmed = confirm(
        `Are you sure you want to delete book with ISBN: ${isbn}?`
    );

    if (!confirmed) {
        return;
    }

    try {

        const result = await apiRequest(
            ENDPOINTS.delete + encodeURIComponent(isbn),
            {
                method: "DELETE"
            }
        );

        showMessage(result.message || "Book deleted successfully!");

        await loadBooks();

    } catch (error) {

        console.error("Delete Book Error:", error);

        showMessage(getErrorMessage(error), "danger");

    }

}

// ========================================
// TABLE BUTTON EVENTS
// ========================================

document.getElementById("bookTable").addEventListener("click", function(event) {

    const editButton = event.target.closest(".edit-btn");
    const deleteButton = event.target.closest(".delete-btn");

    if (editButton) {
        openEditModal(editButton.dataset.isbn);
    }

    if (deleteButton) {
        deleteBook(deleteButton.dataset.isbn);
    }

});


// ========================================
// INITIAL LOAD
// ========================================

loadBooks();