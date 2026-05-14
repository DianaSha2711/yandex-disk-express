import { Router, Request, Response } from 'express';
import multer from 'multer';
import path from 'path';
import { YandexDiskService } from '../services/yandex-disk';

const router = Router();

// Проверяем наличие токена
const token = process.env.YANDEX_TOKEN;
if (!token) {
  console.error('❌ ОШИБКА: YANDEX_TOKEN не установлен в .env файле');
  process.exit(1);
}

const diskService = new YandexDiskService(token);

// Настройка multer для загрузки файлов
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, 'uploads/');
  },
  filename: (req, file, cb) => {
    // Сохраняем с оригинальным именем
    cb(null, file.originalname);
  },
});

const upload = multer({ storage });

// Создаем папку для загрузок если её нет
import fs from 'fs';
if (!fs.existsSync('uploads')) {
  fs.mkdirSync('uploads');
}

// GET /api/files - Получить список файлов
router.get('/files', async (req: Request, res: Response) => {
  console.log("/files")
  try {
    const folderPath = (req.query.path as string) || '/';
    const folders = await diskService.listFolder(folderPath);
    const formattedFiles = folders.map(file => ({
      name: file.name,
      path: file.path,
      type: file.type,
      size: file.size,
      modified: file.modified,
      mimeType: file.mime_type,
    }));

    res.json({
      success: true,
      data: formattedFiles,
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

// GET /api/files/download - Скачать/прочитать файл
router.get('/files/download', async (req: Request, res: Response) => {
  try {
    const filePath = req.query.path as string;
    
    if (!filePath) {
      return res.status(400).json({
        success: false,
        error: 'Укажите путь к файлу (path)',
      });
    }

    const content = await diskService.downloadFile(filePath);
    
    res.json({
      success: true,
      data: content,
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

// POST /api/files/upload - Загрузить файл
router.post('/files/upload', upload.single('file'), async (req: Request, res: Response) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        error: 'Файл не прикреплен',
      });
    }

    const remoteFileName = req.file.originalname;
    const localFilePath = req.file.path;

    await diskService.uploadFile(localFilePath, remoteFileName);

    // Удаляем временный файл
    fs.unlinkSync(localFilePath);

    res.json({
      success: true,
      message: `Файл "${remoteFileName}" успешно загружен на Яндекс.Диск`,
      fileName: remoteFileName,
    });
  } catch (error: any) {
    // Удаляем временный файл в случае ошибки
    if (req.file) {
      fs.unlinkSync(req.file.path);
    }
    
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

// DELETE /api/files/delete - Удалить файл
router.delete('/files/delete', async (req: Request, res: Response) => {
  try {
    const filePath = req.query.path as string;
    
    if (!filePath) {
      return res.status(400).json({
        success: false,
        error: 'Укажите путь к файлу (path)',
      });
    }

    await diskService.deleteFile(filePath);

    res.json({
      success: true,
      message: `Файл "${filePath}" успешно удален`,
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

// POST /api/files/folder - Создать папку
router.post('/files/folder', async (req: Request, res: Response) => {
  try {
    const folderPath = req.body.path;
    
    if (!folderPath) {
      return res.status(400).json({
        success: false,
        error: 'Укажите путь к папке (path)',
      });
    }

    await diskService.createFolder(folderPath);

    res.json({
      success: true,
      message: `Папка "${folderPath}" успешно создана`,
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

router.post('/files/write', async (req: Request, res: Response) => {
  try {
    const { path: filePath, content } = req.body;
    
    // Проверяем обязательные параметры
    if (!filePath) {
      return res.status(400).json({
        success: false,
        error: 'Укажите путь к файлу (path)',
      });
    }

    if (content === undefined || content === null) {
      return res.status(400).json({
        success: false,
        error: 'Укажите содержимое файла (content)',
      });
    }

    console.log(`\n📝 Запись текста в файл: ${filePath}`);
    console.log(`📄 Размер контента: ${content.length} символов`);

    const result = await diskService.writeTextFile(filePath, content);
    
    res.json({
      success: true,
      data: result,
    });
  } catch (error: any) {
    console.error('❌ Ошибка при записи текста:', error);
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

// POST /api/files/write-json - Записать JSON в файл
router.post('/files/write-json', async (req: Request, res: Response) => {
  try {
    const { path: filePath, data } = req.body;
    
    if (!filePath) {
      return res.status(400).json({
        success: false,
        error: 'Укажите путь к файлу (path)',
      });
    }

    if (!data) {
      return res.status(400).json({
        success: false,
        error: 'Укажите данные (data)',
      });
    }

    console.log(`\n📝 Запись JSON в файл: ${filePath}`);
    
    const result = await diskService.writeJsonFile(filePath, data);
    
    res.json({
      success: true,
      data: result,
    });
  } catch (error: any) {
    console.error('❌ Ошибка при записи JSON:', error);
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

// POST /api/files/append - Добавить текст в конец файла
router.post('/files/append', async (req: Request, res: Response) => {
  try {
    const { path: filePath, content } = req.body;
    
    if (!filePath) {
      return res.status(400).json({
        success: false,
        error: 'Укажите путь к файлу (path)',
      });
    }

    if (!content) {
      return res.status(400).json({
        success: false,
        error: 'Укажите текст для добавления (content)',
      });
    }

    console.log(`\n📝 Добавление текста в файл: ${filePath}`);
    
    const result = await diskService.appendTextFile(filePath, content);
    
    res.json({
      success: true,
      data: result,
    });
  } catch (error: any) {
    console.error('❌ Ошибка при добавлении текста:', error);
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

// POST /api/files/save - Универсальный метод (текст или JSON)
router.post('/files/save', async (req: Request, res: Response) => {
  try {
    const { path: filePath, content, type = 'text' } = req.body;
    
    if (!filePath) {
      return res.status(400).json({
        success: false,
        error: 'Укажите путь к файлу (path)',
      });
    }

    if (!content) {
      return res.status(400).json({
        success: false,
        error: 'Укажите содержимое (content)',
      });
    }

    console.log(`\n💾 Сохранение в файл: ${filePath} (тип: ${type})`);
    
    let result;
    if (type === 'json') {
      // Если content - строка, парсим её как JSON
      const jsonData = typeof content === 'string' ? JSON.parse(content) : content;
      result = await diskService.writeJsonFile(filePath, jsonData);
    } else {
      // По умолчанию сохраняем как текст
      const textContent = typeof content === 'object' ? JSON.stringify(content, null, 2) : content;
      result = await diskService.writeTextFile(filePath, textContent);
    }
    
    res.json({
      success: true,
      data: result,
    });
  } catch (error: any) {
    console.error('❌ Ошибка при сохранении:', error);
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});


export { router as fileRoutes };