"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.YandexDiskService = void 0;
const axios_1 = __importDefault(require("axios"));
const fs_1 = __importDefault(require("fs"));
class YandexDiskService {
    constructor(token) {
        this.token = token;
        this.client = axios_1.default.create({
            baseURL: 'https://cloud-api.yandex.net/v1',
            headers: {
                'Authorization': `OAuth ${this.token}`,
                'Accept': 'application/json',
                'Content-Type': 'application/json',
            },
        });
        // Добавляем перехватчик для логирования
        this.client.interceptors.request.use(request => {
            console.log('🚀 Запрос:', {
                method: request.method,
                url: request.url,
                params: request.params,
            });
            return request;
        });
        this.client.interceptors.response.use(response => {
            console.log('✅ Ответ:', {
                status: response.status,
                url: response.config.url,
                data: JSON.stringify(response.data).substring(0, 200) + '...',
            });
            return response;
        }, error => {
            console.error('❌ Ошибка:', {
                status: error.response?.status,
                url: error.config?.url,
                data: error.response?.data,
            });
            return Promise.reject(error);
        });
    }
    // Получить список ВСЕХ файлов на диске (плоский список)
    async listFiles(limit = 100, offset = 0) {
        try {
            console.log('📋 Запрашиваю все файлы (плоский список)');
            const response = await this.client.get('/disk/resources/files', {
                params: { limit, offset },
            });
            console.log(`📦 Получено ${response.data.items?.length || 0} элементов`);
            if (response.data && response.data.items) {
                // Фильтруем только папки для отладки
                const folders = response.data.items.filter(item => item.type === 'dir');
                console.log('📁 Найдено папок:', folders.length);
                folders.forEach(f => console.log(`  - ${f.name} (${f.path})`));
                return response.data.items;
            }
            return [];
        }
        catch (error) {
            console.error('❌ Ошибка в listFiles:', error);
            if (axios_1.default.isAxiosError(error)) {
                console.error('Детали ошибки:', {
                    status: error.response?.status,
                    data: error.response?.data,
                });
            }
            throw new Error('Не удалось получить список файлов');
        }
    }
    // Получить содержимое конкретной папки (правильный метод!)
    async listFolder(folderPath = '/') {
        try {
            console.log(`📂 Запрашиваю содержимое папки: "${folderPath}"`);
            const response = await this.client.get('/disk/resources', {
                params: {
                    path: folderPath,
                    limit: 100,
                },
            });
            console.log('📦 Структура ответа:', Object.keys(response.data));
            // ПРАВИЛЬНО: данные находятся в _embedded.items
            if (response.data && response.data._embedded && response.data._embedded.items) {
                const items = response.data._embedded.items;
                console.log(`✅ Найдено ${items.length} элементов в папке "${folderPath}"`);
                items.forEach(item => {
                    console.log(`  ${item.type === 'dir' ? '📁' : '📄'} ${item.name} (${item.path})`);
                });
                return items;
            }
            console.log(`📭 Папка "${folderPath}" пуста`);
            return [];
        }
        catch (error) {
            console.error(`❌ Ошибка при получении папки "${folderPath}":`, error);
            if (axios_1.default.isAxiosError(error)) {
                console.error('Детали:', {
                    status: error.response?.status,
                    data: error.response?.data,
                });
            }
            throw new Error(`Не удалось получить содержимое папки "${folderPath}"`);
        }
    }
    // Скачать файл
    async downloadFile(filePath) {
        try {
            console.log(`📥 Скачиваю файл: ${filePath}`);
            // Получаем ссылку для скачивания
            const linkResponse = await this.client.get('/disk/resources/download', { params: { path: filePath } });
            const downloadUrl = linkResponse.data.href;
            console.log(`🔗 Получена ссылка для скачивания: ${downloadUrl.substring(0, 50)}...`);
            // Скачиваем файл
            const fileResponse = await axios_1.default.get(downloadUrl, {
                responseType: 'text',
            });
            console.log(`✅ Файл скачан, размер: ${fileResponse.data.length} символов`);
            return fileResponse.data;
        }
        catch (error) {
            console.error('❌ Ошибка при скачивании:', error);
            throw new Error('Не удалось скачать файл');
        }
    }
    // Загрузить файл на диск
    async uploadFile(localFilePath, remoteFileName) {
        try {
            console.log(`📤 Загружаю файл: ${localFilePath} -> ${remoteFileName}`);
            // Получаем ссылку для загрузки
            const uploadUrlResponse = await this.client.get('/disk/resources/upload', {
                params: {
                    path: remoteFileName,
                    overwrite: true,
                }
            });
            const uploadUrl = uploadUrlResponse.data.href;
            console.log(`🔗 Получена ссылка для загрузки`);
            // Читаем файл
            if (!fs_1.default.existsSync(localFilePath)) {
                throw new Error(`Файл не найден: ${localFilePath}`);
            }
            const fileContent = fs_1.default.readFileSync(localFilePath);
            console.log(`📄 Размер файла: ${fileContent.length} байт`);
            // Загружаем
            const uploadResponse = await axios_1.default.put(uploadUrl, fileContent, {
                headers: {
                    'Content-Type': 'application/octet-stream',
                },
            });
            console.log(`✅ Файл успешно загружен`);
            return uploadResponse.data;
        }
        catch (error) {
            console.error('❌ Ошибка при загрузке:', error);
            throw new Error('Не удалось загрузить файл на диск');
        }
    }
    // Удалить файл
    async deleteFile(filePath) {
        try {
            console.log(`🗑 Удаляю: ${filePath}`);
            await this.client.delete('/disk/resources', {
                params: {
                    path: filePath,
                    permanently: true,
                }
            });
            console.log(`✅ Файл/папка удалены`);
        }
        catch (error) {
            console.error('❌ Ошибка при удалении:', error);
            throw new Error('Не удалось удалить файл');
        }
    }
    // Создать папку
    async createFolder(folderPath) {
        try {
            console.log(`📁 Создаю папку: ${folderPath}`);
            await this.client.put('/disk/resources', null, {
                params: { path: folderPath }
            });
            console.log(`✅ Папка создана`);
        }
        catch (error) {
            console.error('❌ Ошибка при создании папки:', error);
            throw new Error('Не удалось создать папку');
        }
    }
    // Получить информацию о диске (для проверки токена)
    async getDiskInfo() {
        try {
            const response = await this.client.get('/disk');
            console.log('💿 Информация о диске:', response.data);
            return response.data;
        }
        catch (error) {
            console.error('❌ Ошибка при получении информации о диске:', error);
            throw new Error('Не удалось получить информацию о диске. Проверьте токен.');
        }
    }
    // В класс YandexDiskService добавьте новый метод:
    // Записать текст в файл на Яндекс.Диске
    async writeTextFile(remotePath, content) {
        try {
            console.log(`📝 Записываю текст в файл: ${remotePath}`);
            console.log(`📄 Размер текста: ${content.length} символов`);
            // Получаем ссылку для загрузки
            const uploadUrlResponse = await this.client.get('/disk/resources/upload', {
                params: {
                    path: remotePath,
                    overwrite: true, // Перезаписывать если существует
                }
            });
            const uploadUrl = uploadUrlResponse.data.href;
            console.log(`🔗 Получена ссылка для загрузки`);
            // Конвертируем текст в Buffer
            const textBuffer = Buffer.from(content, 'utf-8');
            // Загружаем текст как файл
            const uploadResponse = await axios_1.default.put(uploadUrl, textBuffer, {
                headers: {
                    'Content-Type': 'text/plain; charset=utf-8',
                },
            });
            console.log(`✅ Текст успешно записан в файл "${remotePath}"`);
            return {
                success: true,
                path: remotePath,
                size: textBuffer.length,
                message: `Файл "${remotePath}" успешно создан/обновлен`,
            };
        }
        catch (error) {
            console.error('❌ Ошибка при записи текста:', error);
            if (axios_1.default.isAxiosError(error)) {
                console.error('Детали:', {
                    status: error.response?.status,
                    data: error.response?.data,
                });
            }
            throw new Error(`Не удалось записать текст в файл "${remotePath}"`);
        }
    }
    // Записать JSON в файл на Яндекс.Диске
    async writeJsonFile(remotePath, data) {
        try {
            console.log(`📝 Записываю JSON в файл: ${remotePath}`);
            const jsonContent = JSON.stringify(data, null, 2);
            // Получаем ссылку для загрузки
            const uploadUrlResponse = await this.client.get('/disk/resources/upload', {
                params: {
                    path: remotePath,
                    overwrite: true,
                }
            });
            const uploadUrl = uploadUrlResponse.data.href;
            // Конвертируем JSON в Buffer
            const jsonBuffer = Buffer.from(jsonContent, 'utf-8');
            // Загружаем
            const uploadResponse = await axios_1.default.put(uploadUrl, jsonBuffer, {
                headers: {
                    'Content-Type': 'application/json; charset=utf-8',
                },
            });
            console.log(`✅ JSON успешно записан в файл "${remotePath}"`);
            return {
                success: true,
                path: remotePath,
                size: jsonBuffer.length,
                message: `JSON файл "${remotePath}" успешно создан/обновлен`,
            };
        }
        catch (error) {
            console.error('❌ Ошибка при записи JSON:', error);
            throw new Error(`Не удалось записать JSON в файл "${remotePath}"`);
        }
    }
    // Добавить текст в конец файла (append)
    async appendTextFile(remotePath, content) {
        try {
            console.log(`📝 Добавляю текст в файл: ${remotePath}`);
            // Сначала скачиваем существующий файл
            let existingContent = '';
            try {
                existingContent = await this.downloadFile(remotePath);
                console.log(`📄 Существующий размер: ${existingContent.length} символов`);
            }
            catch (error) {
                console.log('📄 Файл не существует, создаем новый');
            }
            // Добавляем новый текст
            const newContent = existingContent + '\n' + content;
            // Записываем обновленный файл
            const result = await this.writeTextFile(remotePath, newContent);
            console.log(`✅ Текст добавлен в файл "${remotePath}"`);
            return {
                ...result,
                message: `Текст добавлен в файл "${remotePath}"`,
            };
        }
        catch (error) {
            console.error('❌ Ошибка при добавлении текста:', error);
            throw new Error(`Не удалось добавить текст в файл "${remotePath}"`);
        }
    }
}
exports.YandexDiskService = YandexDiskService;
