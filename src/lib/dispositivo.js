// Reduz fotos no próprio telemóvel antes de guardar/enviar (rede fraca e pouco espaço).
const MAX_LADO = 1280;
const QUALIDADE = 0.72;

/** File (da câmara/galeria) → "data:image/jpeg;base64,…" com o lado maior ≤ 1280 px. */
export function comprimirImagem(ficheiro, { maxLado = MAX_LADO, qualidade = QUALIDADE } = {}) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(ficheiro);
    const img = new Image();
    img.onload = () => {
      const escala = Math.min(1, maxLado / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * escala);
      canvas.height = Math.round(img.height * escala);
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL('image/jpeg', qualidade));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Não foi possível ler a imagem.')); };
    img.src = url;
  });
}

/** Posição GPS atual: { latitude, longitude, precisao } (rejeita com mensagem em português). */
export function obterPosicao({ tempo = 20000 } = {}) {
  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) return reject(new Error('Este aparelho não tem GPS disponível.'));
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ latitude: p.coords.latitude, longitude: p.coords.longitude, precisao: p.coords.accuracy }),
      (e) => reject(new Error(e.code === 1 ? 'Autorize a localização para fazer o check-in.' : 'Não foi possível obter o GPS. Vá para perto de uma janela e tente de novo.')),
      { enableHighAccuracy: true, timeout: tempo, maximumAge: 30000 },
    );
  });
}
