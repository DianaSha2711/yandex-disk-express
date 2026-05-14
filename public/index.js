const API_URL = '/api';
let currentPath = '/';

// Загрузка файлов при старте
document.addEventListener('DOMContentLoaded', () => {
    loadFiles(currentPath);
    setupEventListeners();
});

function setupEventListeners() {
    // Загрузка файла через форму
    document.getElementById('uploadForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        await handleFileUpload();
    });

    // Также можно добавить обработчик на сам input для автоматической загрузки
    document.getElementById('fileInput').addEventListener('change', async (e) => {
        const file = e.target.files[0];
        if (file) {
            console.log('📄 Выбран файл:', file.name);
            console.log('📏 Размер:', formatFileSize(file.size));
            console.log('📋 Тип:', file.type);
            
            // Показываем информацию о файле
            showFileInfo(file);
        }
    });

    // Drag and drop для файлов
    const fileInput = document.getElementById('fileInput');
    const uploadForm = document.getElementById('uploadForm');
    
    ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
        uploadForm.addEventListener(eventName, preventDefaults, false);
    });
    
    function preventDefaults(e) {
        e.preventDefault();
        e.stopPropagation();
    }
    
    ['dragenter', 'dragover'].forEach(eventName => {
        uploadForm.addEventListener(eventName, () => {
            uploadForm.classList.add('dragover');
        });
    });
    
    ['dragleave', 'drop'].forEach(eventName => {
        uploadForm.addEventListener(eventName, () => {
            uploadForm.classList.remove('dragover');
        });
    });
    
    uploadForm.addEventListener('drop', (e) => {
        const dt = e.dataTransfer;
        const files = dt.files;
        if (files.length > 0) {
            document.getElementById('fileInput').files = files;
            showFileInfo(files[0]);
        }
    });

    // Создание папки
    document.getElementById('createFolderForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const folderName = e.target.querySelector('input').value;
        const fullPath = currentPath === '/' ? `/${folderName}` : `${currentPath}/${folderName}`;
        
        try {
            const response = await fetch(`${API_URL}/files/folder`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ path: fullPath })
            });
            
            const result = await response.json();
            
            if (result.success) {
                showMessage(result.message, 'success');
                e.target.reset();
                loadFiles(currentPath);
            } else {
                showMessage(result.error, 'error');
            }
        } catch (error) {
            showMessage('Ошибка при создании папки', 'error');
        }
    });

    // Запись текста
    document.getElementById('writeTextForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const filePath = e.target.querySelector('[name="filePath"]').value;
        const content = e.target.querySelector('[name="content"]').value;
        
        try {
            showMessage('Сохраняю текст...', 'info');
            
            const response = await fetch(`${API_URL}/files/write`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    path: filePath,
                    content: content,
                }),
            });
            
            const result = await response.json();
            
            if (result.success) {
                showMessage(`✅ ${result.data.message}`, 'success');
                e.target.reset();
                loadFiles(currentPath);
            } else {
                showMessage(result.error, 'error');
            }
        } catch (error) {
            showMessage('Ошибка при сохранении текста', 'error');
            console.error('Error:', error);
        }
    });

    // Запись JSON
    document.getElementById('writeJsonForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const filePath = e.target.querySelector('[name="filePath"]').value;
        const jsonData = e.target.querySelector('[name="jsonData"]').value;
        
        try {
            const parsedData = JSON.parse(jsonData);
            
            showMessage('Сохраняю JSON...', 'info');
            
            const response = await fetch(`${API_URL}/files/write-json`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    path: filePath,
                    data: parsedData,
                }),
            });
            
            const result = await response.json();
            
            if (result.success) {
                showMessage(`✅ ${result.data.message}`, 'success');
                e.target.reset();
                loadFiles(currentPath);
            } else {
                showMessage(result.error, 'error');
            }
        } catch (error) {
            if (error instanceof SyntaxError) {
                showMessage('Ошибка: невалидный JSON формат', 'error');
            } else {
                showMessage('Ошибка при сохранении JSON', 'error');
            }
            console.error('Error:', error);
        }
    });
}

// Основная функция обработки загрузки файла
async function handleFileUpload() {
    const fileInput = document.getElementById('fileInput');
    const file = fileInput.files[0];
    
    if (!file) {
        showMessage('Пожалуйста, выберите файл', 'error');
        return;
    }
    
    console.log('📤 Начинаю загрузку файла:', file.name);
    console.log('📏 Размер:', formatFileSize(file.size));
    
    // Проверяем размер файла (например, максимум 100MB)
    const maxSize = 100 * 1024 * 1024; // 100MB
    if (file.size > maxSize) {
        showMessage(`Файл слишком большой. Максимальный размер: ${formatFileSize(maxSize)}`, 'error');
        return;
    }
    
    // Проверяем тип файла (опционально)
    const allowedTypes = [
        'text/plain',
        'text/html',
        'text/css',
        'text/javascript',
        'application/json',
        'application/xml',
        'image/jpeg',
        'image/png',
        'image/gif',
        'application/pdf',
        'application/zip',
        // Можно добавить другие типы
    ];
    
    // Показываем прогресс загрузки
    showMessage('Загружаю файл...', 'info');
    
    try {
        const formData = new FormData();
        formData.append('file', file);
        
        // Если нужно указать конкретный путь на Яндекс.Диске
        // formData.append('path', '/custom/path/' + file.name);
        
        const response = await fetch(`${API_URL}/files/upload`, {
            method: 'POST',
            body: formData,
            // Не устанавливаем Content-Type, браузер сам установит с boundary
        });
        
        const result = await response.json();
        
        if (result.success) {
            showMessage(`✅ ${result.message}`, 'success');
            
            // Очищаем input
            fileInput.value = '';
            
            // Скрываем информацию о файле
            hideFileInfo();
            
            // Обновляем список файлов
            await loadFiles(currentPath);
            
            console.log('✅ Файл успешно загружен:', result);
        } else {
            showMessage(`❌ ${result.error}`, 'error');
            console.error('Ошибка загрузки:', result);
        }
    } catch (error) {
        showMessage('Ошибка сети при загрузке файла', 'error');
        console.error('Ошибка:', error);
    }
}

// Функция для чтения и отображения содержимого текстового файла
async function readTextFile(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        
        reader.onload = (e) => {
            resolve(e.target.result);
        };
        
        reader.onerror = (e) => {
            reject(new Error('Ошибка чтения файла'));
        };
        
        // Читаем как текст
        reader.readAsText(file, 'UTF-8');
    });
}

// Показать информацию о выбранном файле
function showFileInfo(file) {
    // Создаем или обновляем блок с информацией
    let infoBlock = document.getElementById('fileInfo');
    
    if (!infoBlock) {
        infoBlock = document.createElement('div');
        infoBlock.id = 'fileInfo';
        infoBlock.className = 'file-info-block';
        document.getElementById('uploadForm').appendChild(infoBlock);
    }
    
    const fileType = file.type || 'неизвестный';
    const isTextFile = file.type.startsWith('text/') || 
                       file.type === 'application/json' ||
                       file.name.endsWith('.txt') ||
                       file.name.endsWith('.json') ||
                       file.name.endsWith('.xml') ||
                       file.name.endsWith('.csv') ||
                       file.name.endsWith('.log');
    
    infoBlock.innerHTML = `
        <div style="margin-top: 10px; padding: 10px; background: #f8f9fa; border-radius: 5px;">
            <h4>📄 Информация о файле:</h4>
            <p><strong>Имя:</strong> ${file.name}</p>
            <p><strong>Размер:</strong> ${formatFileSize(file.size)}</p>
            <p><strong>Тип:</strong> ${fileType}</p>
            <p><strong>Последнее изменение:</strong> ${new Date(file.lastModified).toLocaleString()}</p>
            
            ${isTextFile ? `
                <button onclick="previewTextFile()" class="btn btn-info" style="margin-top: 10px;">
                    👁 Предпросмотр содержимого
                </button>
                <div id="filePreview" style="display: none; margin-top: 10px;">
                    <pre style="background: white; padding: 10px; border: 1px solid #ddd; border-radius: 5px; max-height: 300px; overflow: auto;"></pre>
                </div>
            ` : ''}
        </div>
    `;
    
    // Сохраняем файл глобально для предпросмотра
    window.selectedFile = file;
}

// Предпросмотр текстового файла
async function previewTextFile() {
    const file = window.selectedFile;
    if (!file) return;
    
    const previewDiv = document.getElementById('filePreview');
    const preElement = previewDiv.querySelector('pre');
    
    try {
        const content = await readTextFile(file);
        preElement.textContent = content;
        previewDiv.style.display = 'block';
    } catch (error) {
        showMessage('Ошибка при чтении файла', 'error');
    }
}

// Скрыть информацию о файле
function hideFileInfo() {
    const infoBlock = document.getElementById('fileInfo');
    if (infoBlock) {
        infoBlock.remove();
    }
    window.selectedFile = null;
}

async function loadFiles(path) {
    const fileList = document.getElementById('fileList');
    fileList.innerHTML = '<div class="loading">Загрузка...</div>';
    
    try {
        const response = await fetch(`${API_URL}/files?path=${encodeURIComponent(path)}`);
        const result = await response.json();
        
        if (result.success) {
            updateBreadcrumb(path);
            renderFiles(result.data);
        } else {
            fileList.innerHTML = `<div class="error">${result.error}</div>`;
        }
    } catch (error) {
        fileList.innerHTML = '<div class="error">Ошибка при загрузке файлов</div>';
    }
}

function renderFiles(files) {
    const fileList = document.getElementById('fileList');
    
    if (!files || files.length === 0) {
        fileList.innerHTML = '<div class="empty-state">📭 Папка пуста</div>';
        return;
    }
    
    fileList.innerHTML = files.map(file => `
        <li class="file-item">
            <div class="file-info">
                <span class="file-icon">${file.type === 'dir' ? '📁' : '📄'}</span>
                <div>
                    <div class="file-name" style="cursor: ${file.type === 'dir' ? 'pointer' : 'default'}"
                         onclick="${file.type === 'dir' ? `loadFiles('${file.path}')` : ''}"
                         title="${file.type === 'dir' ? 'Открыть папку' : file.name}">
                        ${file.name}
                    </div>
                    <div class="file-size">
                        ${formatFileSize(file.size)}
                        ${file.modified ? ` · ${new Date(file.modified).toLocaleDateString()}` : ''}
                    </div>
                </div>
            </div>
            <div class="file-actions">
                ${file.type === 'file' ? `<button class="btn btn-info" onclick="downloadFile('${file.path}')">📥 Скачать</button>` : ''}
                <button class="btn btn-danger" onclick="deleteFile('${file.path}')">🗑 Удалить</button>
            </div>
        </li>
    `).join('');
}

function updateBreadcrumb(path) {
    const breadcrumb = document.getElementById('breadcrumb');
    const parts = path.split('/').filter(p => p);
    
    let html = '<span class="breadcrumb-item" onclick="loadFiles(\'/\')">🏠 Корень</span>';
    let currentPath = '';
    
    parts.forEach((part, index) => {
        currentPath += '/' + part;
        html += `
            <span> / </span>
            <span class="breadcrumb-item ${index === parts.length - 1 ? 'active' : ''}" 
                  onclick="loadFiles('${currentPath}')">
                ${part}
            </span>
        `;
    });
    
    breadcrumb.innerHTML = html;
}

async function downloadFile(filePath) {
    try {
        showMessage('Скачивание файла...', 'info');
        const response = await fetch(`${API_URL}/files/download?path=${encodeURIComponent(filePath)}`);
        const result = await response.json();
        
        if (result.success) {
            // Определяем тип контента по расширению файла
            const extension = filePath.split('.').pop().toLowerCase();
            const mimeTypes = {
                'txt': 'text/plain',
                'html': 'text/html',
                'css': 'text/css',
                'js': 'text/javascript',
                'json': 'application/json',
                'xml': 'application/xml',
                'csv': 'text/csv',
            };
            
            const mimeType = mimeTypes[extension] || 'text/plain';
            
            // Создаем blob и скачиваем
            const blob = new Blob([result.data], { type: mimeType });
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = filePath.split('/').pop();
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            window.URL.revokeObjectURL(url);
            
            showMessage('Файл успешно скачан', 'success');
        } else {
            showMessage(result.error, 'error');
        }
    } catch (error) {
        showMessage('Ошибка при скачивании файла', 'error');
    }
}

async function deleteFile(filePath) {
    if (!confirm(`Вы уверены, что хотите удалить "${filePath}"?`)) {
        return;
    }
    
    try {
        const response = await fetch(`${API_URL}/files/delete?path=${encodeURIComponent(filePath)}`, {
            method: 'DELETE'
        });
        
        const result = await response.json();
        
        if (result.success) {
            showMessage(result.message, 'success');
            loadFiles(currentPath);
        } else {
            showMessage(result.error, 'error');
        }
    } catch (error) {
        showMessage('Ошибка при удалении файла', 'error');
    }
}

function formatFileSize(bytes) {
    if (!bytes || bytes === 0) return '';
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(1024));
    return (bytes / Math.pow(1024, i)).toFixed(2) + ' ' + sizes[i];
}

function showMessage(message, type) {
    const container = document.getElementById('messageContainer');
    const className = type === 'error' ? 'error' : type === 'success' ? 'success' : '';
    
    container.innerHTML = `<div class="${className}">${message}</div>`;
    
    // Автоматически скрываем через 5 секунд
    setTimeout(() => {
        if (container.innerHTML === `<div class="${className}">${message}</div>`) {
            container.innerHTML = '';
        }
    }, 5000);
}