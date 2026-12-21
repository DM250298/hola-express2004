/**
 * Achica una foto antes de subirla.
 *
 * La cámara de un teléfono saca 4 a 12 MB por foto; una factura se lee igual
 * de bien con el lado largo en 2000 px, que pesa unas diez veces menos. Eso es
 * lo que hace que subir tres hojas con la señal del depósito no tarde un minuto.
 *
 * Es best-effort: si el navegador no puede decodificar la imagen (formato raro,
 * sin memoria) devuelve el archivo original y que decida el límite del upload.
 */
export async function comprimirImagen(
  archivo: File,
  maxLado = 2000,
  calidad = 0.82
): Promise<File> {
  if (!archivo.type.startsWith('image/')) return archivo
  if (typeof createImageBitmap !== 'function') return archivo

  try {
    // `from-image` respeta la rotación EXIF: sin esto las fotos verticales
    // quedan acostadas en algunos teléfonos.
    const bitmap = await createImageBitmap(archivo, {
      imageOrientation: 'from-image',
    })
    const escala = Math.min(1, maxLado / Math.max(bitmap.width, bitmap.height))
    const ancho = Math.max(1, Math.round(bitmap.width * escala))
    const alto = Math.max(1, Math.round(bitmap.height * escala))

    const canvas = document.createElement('canvas')
    canvas.width = ancho
    canvas.height = alto
    const ctx = canvas.getContext('2d')
    if (!ctx) {
      bitmap.close()
      return archivo
    }
    ctx.drawImage(bitmap, 0, 0, ancho, alto)
    bitmap.close()

    const blob = await new Promise<Blob | null>((resolver) =>
      canvas.toBlob(resolver, 'image/jpeg', calidad)
    )
    // Si no achicó nada (ya venía chica y comprimida) se sube la original.
    if (!blob || blob.size >= archivo.size) return archivo

    const nombre = archivo.name.replace(/\.[^.]+$/, '') || 'foto'
    return new File([blob], `${nombre}.jpg`, { type: 'image/jpeg' })
  } catch {
    return archivo
  }
}
