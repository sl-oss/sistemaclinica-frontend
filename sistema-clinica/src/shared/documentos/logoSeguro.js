export function logoSeguro(url){return typeof url==='string'&&(/^(https?:\/\/)/i.test(url)||/^data:image\/(png|jpeg|webp);base64,/i.test(url))?url:null;}
