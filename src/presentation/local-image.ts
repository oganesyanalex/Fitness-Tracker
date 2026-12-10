import { photoTypes } from '../domain/wellness'

export async function verifyLocalImage(image: Blob, maxBytes: number) {
  if (!photoTypes.includes(image.type) || !image.size || image.size > maxBytes) {
    throw new Error('Выберите фото JPG, PNG или WebP размером до ' + maxBytes / 1024 / 1024 + ' МБ.')
  }
  const url = URL.createObjectURL(image)
  try {
    const preview = new Image()
    preview.src = url
    await preview.decode()
  } catch {
    throw new Error('Изображение не открывается. Выберите другой файл.')
  } finally {
    URL.revokeObjectURL(url)
  }
}
