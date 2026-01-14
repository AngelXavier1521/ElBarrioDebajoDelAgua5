const API_KEY = "e395871e1f7e47bd2bdd5c0f60a3db43";

// --- DATOS INICIALES ---
const noticiasData = [
    { id: 1, t: "Niveles del Canal de la Compañía al 70%", img: "https://images.unsplash.com/photo-1545048702-79362596cdc9?w=400" },
    { id: 2, t: "Chimalhuacán inicia limpieza de cárcamos", img: "https://images.unsplash.com/photo-1584824486509-112e4181ff6b?w=400" },
    { id: 3, t: "Línea A: Reportan retrasos por encharcamientos", img: "https://images.unsplash.com/photo-1510511459019-5dee997dd1db?w=400" },
    { id: 4, t: "Alerta en colonias bajas de Nezahualcóyotl", img: "https://images.unsplash.com/photo-1468413253725-0d5181091126?w=400" }
];

const quickTipsData = [
    "¡Emergencia! Llama al 911 o Protección Civil.",
    "Nunca intentes cruzar calles inundadas.",
    "Desconecta la luz y el gas si el agua sube.",
    "Ten lista tu mochila de emergencia.",
    "Aléjate de cables eléctricos caídos."
];

const manualDetalle = {
    antes: ["Identificar rutas de evacuación.", "Guardar documentos en plástico.", "Limpiar coladeras frente a casa.", "Tener radio y linterna listos."],
    durante: ["No cruzar ríos o arroyos.", "Desconectar energía eléctrica.", "Subir a pisos superiores.", "Evitar cables caídos."],
    despues: ["No regresar hasta aviso formal.", "Revisar estructura de la vivienda.", "Beber solo agua embotellada.", "Usar botas de hule."]
};

let newsSwiper, arSwiper;

// NAVEGACIÓN
function changeTab(tabId, element) {
    document.querySelectorAll('.tab-content').forEach(t => t.classList.remove('active'));
    document.getElementById(tabId).classList.add('active');
    document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
    element.classList.add('active');
    document.getElementById('app-container').scrollTop = 0;
    if(tabId === 'ar-section' && arSwiper) arSwiper.update();
    if(tabId === 'inicio' && newsSwiper) newsSwiper.update();
}

function openSemaforoInfo() { document.getElementById('semaforo-modal').style.display = 'flex'; }
function closeSemaforoInfo() { document.getElementById('semaforo-modal').style.display = 'none'; }

function updateGauge(id, value, max) {
    const gaugeElement = document.getElementById(id);
    if (gaugeElement) {
        const percentage = (value / max) * 126; 
        gaugeElement.style.strokeDasharray = `${percentage}, 126`;
    }
}

// FUNCIONES GEOESPACIALES
function calcularDistancia(lat1, lon1, lat2, lon2) {
    const R = 6371;
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
              Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLon/2) * Math.sin(dLon/2);
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
}

async function buscarPuntosRiesgoAuto(lat, lon) {
    const proxStatus = document.getElementById('proximidad-status');
    const proxLista = document.getElementById('lista-proximidad');
    if (!proxStatus || !proxLista) return;

    const query = `[out:json][timeout:25];(way["waterway"~"canal|ditch|drain"](around:2000,${lat},${lon}););out center;`;
    const url = `https://api.allorigins.win/get?url=${encodeURIComponent(`https://overpass-api.de/api/overpass?data=${query}`)}`;

    try {
        const res = await fetch(url);
        const wrapper = await res.json();
        const data = JSON.parse(wrapper.contents);

        if (data.elements && data.elements.length > 0) {
            let masCercano = { dist: 999, nombre: "" };
            data.elements.forEach(el => {
                const cLat = el.center ? el.center.lat : el.lat;
                const cLon = el.center ? el.center.lon : el.lon;
                const d = calcularDistancia(lat, lon, cLat, cLon);
                if (d < masCercano.dist) {
                    masCercano = { dist: d, nombre: el.tags.name || "Canal o Drenaje Local" };
                }
            });
            proxStatus.innerText = "RIESGO DETECTADO";
            proxLista.innerHTML = `⚠️ Estás a <b>${masCercano.dist.toFixed(2)} km</b> de: ${masCercano.nombre}.`;
            proxLista.style.color = "#e74c3c";
        } else {
            proxStatus.innerText = "ZONA SEGURA";
            proxLista.innerText = "No se detectaron canales críticos a 2km a la redonda.";
        }
    } catch (e) {
        proxStatus.innerText = "ESCANEO PENDIENTE";
        proxLista.innerText = "Analizando el mapa... Esto puede tardar unos segundos.";
    }
}

// LÓGICA DE CLIMA
async function loadWeather() {
    navigator.geolocation.getCurrentPosition(async (pos) => {
        const { latitude: lat, longitude: lon } = pos.coords;
        buscarPuntosRiesgoAuto(lat, lon);

        try {
            const [resCurrent, resForecast, resAir] = await Promise.all([
                fetch(`https://api.openweathermap.org/data/2.5/weather?lat=${lat}&lon=${lon}&units=metric&lang=es&appid=${API_KEY}`),
                fetch(`https://api.openweathermap.org/data/2.5/forecast?lat=${lat}&lon=${lon}&units=metric&lang=es&appid=${API_KEY}`),
                fetch(`https://api.openweathermap.org/data/2.5/air_pollution?lat=${lat}&lon=${lon}&appid=${API_KEY}`)
            ]);

            const data = await resCurrent.json();
            const dataForecast = await resForecast.json();
            const dataAir = await resAir.json();
            
            document.getElementById('location-name').innerText = `📍 ${data.name}, MEX`;
            document.getElementById('temp').innerText = `${Math.round(data.main.temp)}°`;
            document.getElementById('weather-desc').innerText = data.weather[0].description.toUpperCase();
            document.getElementById('visibility').innerText = `${(data.visibility / 1000).toFixed(1)} km`;
            document.getElementById('pressure').innerText = `${data.main.pressure} hPa`;
            document.getElementById('feels-like').innerText = `${Math.round(data.main.feels_like)}°C`;
            document.getElementById('humidity').innerText = `${data.main.humidity}%`;
            document.getElementById('wind').innerText = `${data.wind.speed} km/h`;

            const aqiValue = dataAir.list[0].main.aqi;
            const aqiLevels = ["Buena", "Aceptable", "Moderada", "Mala", "Muy Mala"];
            document.getElementById('air-quality').innerText = aqiLevels[aqiValue - 1];
            updateGauge('gauge-air', aqiValue, 5);

            const nextStep = dataForecast.list[1]; 
            const probRain = nextStep.pop ? Math.round(nextStep.pop * 100) : 0;
            const rainVolume = nextStep.rain ? nextStep.rain['3h'] : 0;
            let etiqueta = (probRain > 25) ? (rainVolume > 10 ? "⚠️ RIESGO: Lluvia Torrencial" : "💧 AVISO: Lluvia Moderada") : "☀️ Sin lluvia prevista";

            document.getElementById('next-3h-text').innerHTML = `
                <strong>${nextStep.weather[0].description.toUpperCase()}</strong>
                <span style="display:block; font-weight:700; color:#e67e22; margin:3px 0;">${etiqueta}</span>
                <small style="opacity:0.6;">Probabilidad: ${probRain}% | Volumen: ${rainVolume}mm</small>`;
            
            document.getElementById('rain-chance').innerText = `${probRain}%`;
            updateGauge('gauge-rain', probRain, 100);

            const banner = document.getElementById('semaforo-banner');
            const txt = document.getElementById('semaforo-text');
            const id = data.weather[0].id;
            if ((id >= 200 && id <= 232) || (id >= 502 && id <= 504)) {
                banner.style.backgroundColor = '#ff4b2b'; txt.innerText = "SEMÁFORO: RIESGO ALTO (TORMENTA)";
            } else if ((id >= 300 && id <= 321) || id === 500 || id === 501 || probRain > 90) {
                banner.style.backgroundColor = '#ffa500'; txt.innerText = "SEMÁFORO: RIESGO MEDIO (LLUVIA)";
            } else {
                banner.style.backgroundColor = '#419D78'; txt.innerText = "SEMÁFORO: RIESGO BAJO";
            }
        } catch(e) { console.error(e); }
    }, () => {
        document.getElementById('location-name').innerText = "📍 GPS Desactivado";
    });
}

window.onload = () => {
    const newsWrapper = document.getElementById('news-wrapper');
    if(newsWrapper) {
        noticiasData.forEach(n => {
            newsWrapper.innerHTML += `<div class="swiper-slide"><div class="news-img-card" style="background-image:url('${n.img}')"></div><p style="padding:10px 0; font-weight:bold;">${n.t}</p></div>`;
        });
        newsSwiper = new Swiper(".newsSwiper", { slidesPerView: 1.2, spaceBetween: 15 });
    }

    const arWrapper = document.getElementById('ar-cards-wrapper');
    if(arWrapper) {
        for(let i=1; i<=5; i++) {
            arWrapper.innerHTML += `<div class="swiper-slide"><div class="ar-card-native"><h3>Escena ${i}</h3><button class="action-btn" onclick="location.href='ar_view.html'">VER EN RA</button></div></div>`;
        }
        arSwiper = new Swiper(".tinderSwiper", { effect: "cards" });
    }

    manualDetalle.antes.forEach(t => document.getElementById('list-before').innerHTML += `<li>${t}</li>`);
    manualDetalle.durante.forEach(t => document.getElementById('list-during').innerHTML += `<li>${t}</li>`);
    manualDetalle.despues.forEach(t => document.getElementById('list-after').innerHTML += `<li>${t}</li>`);

    let tipIdx = 0;
    setInterval(() => {
        const tipEl = document.getElementById('current-quick-tip');
        if(tipEl){
            tipEl.style.opacity = 0;
            setTimeout(() => {
                tipEl.innerText = quickTipsData[tipIdx];
                tipEl.style.opacity = 1;
                tipIdx = (tipIdx + 1) % quickTipsData.length;
            }, 500);
        }
    }, 10000);
    loadWeather();
};