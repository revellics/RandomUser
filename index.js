"use strict"

const API_URL = "https://randomuser.me/api/"
// Nazionalità disponibili nella versione 1.4 (vedi documentazione)
const NAZIONALITA = ["AU", "BR", "CA", "CH", "DE", "DK", "ES", "FI", "FR", "GB", "IE", "IN", "IR", "MX", "NL", "NO", "NZ", "RS", "TR", "UA", "US"]

const form = document.querySelector("#filtri")
const scheda = document.querySelector("#scheda")
const messaggio = document.querySelector("#messaggio")
const linkCsv = document.querySelector("#scarica")
const selectNat = document.querySelector("#nat")
const pwLen = document.querySelector("#pwLen")
const pwLenOut = document.querySelector("#pwLenOut")
const bottone = form.querySelector("button[type=submit]")

NAZIONALITA.forEach(n => selectNat.add(new Option(n, n)))
pwLen.addEventListener("input", () => { pwLenOut.textContent = pwLen.value })

// Evita che i dati ricevuti vengano interpretati come HTML
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]))
const data = d => new Date(d).toLocaleDateString("it-IT", { day: "numeric", month: "long", year: "numeric" })

function costruisciParametri() {
    const params = {}
    if (form.gender.value) params.gender = form.gender.value
    const nats = [...selectNat.selectedOptions].map(o => o.value.toLowerCase())
    if (nats.length) params.nat = nats.join(",")
    // password=CHARSETS,LUNGHEZZA
    const charsets = [...document.querySelectorAll(".pw:checked")].map(c => c.value)
    if (charsets.length) params.password = `${charsets.join(",")},${pwLen.value}`
    return params
}

function mostraErrore(testo) {
    messaggio.className = "alert alert-danger"
    messaggio.textContent = testo
}

async function generaProfilo() {
    messaggio.className = "alert d-none"
    bottone.disabled = true
    scheda.innerHTML = `<div class="caricamento">Generazione in corso...</div>`
    try {
        const params = costruisciParametri()
        const risposta = await axios.get(API_URL, { params })
        // In caso di problemi l'API restituisce { error: "..." }
        if (risposta.data.error) throw new Error(risposta.data.error)
        const utente = risposta.data.results[0]
        disegnaScheda(utente)
        const csv = new URLSearchParams({ ...params, seed: risposta.data.info.seed, format: "csv" })
        linkCsv.href = `${API_URL}?${csv}&dl`
    } catch (error) {
        console.error("Error fetching random user data:", error)
        scheda.innerHTML = ""
        mostraErrore("Non è stato possibile generare il profilo. Controlla la connessione e riprova.")
    } finally {
        bottone.disabled = false
    }
}

function disegnaScheda(u) {
    const l = u.location
    scheda.innerHTML = `
        <div class="scheda-testa">
            <img class="foto" src="${esc(u.picture.large)}" alt="Foto di ${esc(u.name.first)} ${esc(u.name.last)}">
            <div>
                <h2 class="scheda-nome">${esc(u.name.title)} ${esc(u.name.first)} ${esc(u.name.last)}</h2>
                <p class="scheda-sub">${esc(u.dob.age)} anni · ${esc(l.city)}, ${esc(l.country)} (${esc(u.nat)})</p>
            </div>
        </div>
        <dl class="scheda-corpo">
            <div><dt>Email</dt><dd>${esc(u.email)}</dd></div>
            <div><dt>Telefono</dt><dd>${esc(u.phone)}<br>${esc(u.cell)} (cellulare)</dd></div>
            <div><dt>Indirizzo</dt><dd>${esc(l.street.name)} ${esc(l.street.number)}<br>${esc(l.postcode)} ${esc(l.city)}, ${esc(l.state)}</dd></div>
            <div><dt>Coordinate</dt><dd>${esc(l.coordinates.latitude)}, ${esc(l.coordinates.longitude)}<br>Fuso ${esc(l.timezone.offset)}</dd></div>
            <div><dt>Nato il</dt><dd>${data(u.dob.date)}</dd></div>
            <div><dt>Registrato dal</dt><dd>${data(u.registered.date)}</dd></div>
            <div><dt>Username</dt><dd>${esc(u.login.username)}</dd></div>
            <div><dt>Password</dt><dd><span class="password">${esc(u.login.password)}</span></dd></div>
            <div><dt>Documento</dt><dd>${esc(u.id.name || "non disponibile")} ${esc(u.id.value || "")}</dd></div>
        </dl>`
}

form.addEventListener("submit", e => {
    e.preventDefault()
    generaProfilo()
})

generaProfilo()

/* ---------- MAZZO INFINITO ---------- */
const tavolo = document.querySelector("#tavolo")
const mazzoEl = document.querySelector("#mazzo")
const guida = document.querySelector("#guida")
const marchio = document.querySelector("#apri-pacchetto")

const TIPI = ["fuoco", "acqua", "erba", "lampo", "psico", "lotta"]
const VISIBILI = 3  // carte impilate sul tavolo
const LOTTO = 5     // profili scaricati a ogni richiesta
const SCORTA = 4    // sotto questa soglia si scaricano altre carte in anticipo

let coda = []       // profili scaricati, non ancora sul tavolo
let mazzo = []      // carte sul tavolo: la prima è quella in cima
let scoperte = 0
let inCaricamento = false
let inErrore = false
let sessione = 0    // serve a ignorare le risposte arrivate dopo la chiusura

function hash(s) {
    let h = 0
    for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) >>> 0
    return h
}

// Rarità da 0 a 4, calcolata sull'uuid del profilo
function rarita(u) {
    const r = hash(u.login.uuid) % 100
    return r < 45 ? 0 : r < 75 ? 1 : r < 90 ? 2 : r < 97 ? 3 : 4
}

function creaCarta(u) {
    const r = rarita(u)
    const el = document.createElement("div")
    el.className = `carta t-${TIPI[hash(u.nat) % TIPI.length]} rar-${r}${r >= 2 ? " olografica" : ""}`
    el.innerHTML = `
        <div class="carta-int">
            <div class="carta-retro"></div>
            <div class="carta-fronte">
                <div class="c-testa">
                    <h3>${esc(u.name.first)} ${esc(u.name.last)}</h3>
                    <span class="c-ps">età <b>${esc(u.dob.age)}</b></span>
                </div>
                <div class="c-img"><img src="${esc(u.picture.large)}" alt="Foto di ${esc(u.name.first)} ${esc(u.name.last)}"></div>
                <p class="c-desc">${esc(u.nat)} · ${esc(u.location.city)}, ${esc(u.location.country)}</p>
                <ul class="c-mosse">
                    <li><i></i><b>Email</b><span>${esc(u.email)}</span></li>
                    <li><i></i><b>Telefono</b><span>${esc(u.phone)}</span></li>
                    <li><i></i><b>Username</b><span>${esc(u.login.username)}</span></li>
                </ul>
            </div>
        </div>`
    return el
}

// Scarica un nuovo lotto solo quando le carte pronte stanno finendo
async function rifornisci() {
    if (inCaricamento || inErrore || coda.length + mazzo.length >= SCORTA) return
    inCaricamento = true
    const mia = sessione
    try {
        const params = costruisciParametri()
        delete params.password
        params.results = LOTTO
        const r = await axios.get(API_URL, { params })
        if (r.data.error) throw new Error(r.data.error)
        if (mia !== sessione) return
        coda.push(...r.data.results)
    } catch (error) {
        console.error("Error fetching random user data:", error)
        if (mia === sessione) inErrore = true
    } finally {
        if (mia === sessione) inCaricamento = false
    }
    if (mia === sessione) aggiorna()
}

function testoGuida() {
    const c = mazzo[0]
    guida.classList.toggle("errore", inErrore && !c)
    if (!c) guida.textContent = inErrore ? "Non riesco a pescare altre carte. Tocca per riprovare." : "Pesco una carta..."
    else if (!c.classList.contains("girata")) guida.textContent = `Carta n. ${scoperte + 1} · tocca per scoprirla`
    else guida.textContent = c.classList.contains("rar-4") ? "Carta rarissima! Tocca per continuare" : "Tocca per passare alla prossima"
}

// Porta sul tavolo le carte pronte e, se serve, ne scarica di nuove
function aggiorna() {
    while (mazzo.length < VISIBILI && coda.length) {
        const c = creaCarta(coda.shift())
        mazzoEl.appendChild(c)
        mazzo.push(c)
    }
    mazzo.forEach((c, i) => {
        c.style.setProperty("--p", i)
        c.style.zIndex = VISIBILI - i
    })
    testoGuida()
    rifornisci()
}

function avanza() {
    const c = mazzo[0]
    if (!c) {
        inErrore = false
        aggiorna()
        return
    }
    if (!c.classList.contains("girata")) {
        c.classList.add("girata")
        testoGuida()
        return
    }
    mazzo.shift()
    scoperte++
    c.style.zIndex = VISIBILI + 1
    c.classList.add("via")
    setTimeout(() => c.remove(), 600)
    inErrore = false
    aggiorna()
}

function apriTavolo() {
    sessione++
    coda = []
    mazzo = []
    scoperte = 0
    inCaricamento = false
    inErrore = false
    mazzoEl.innerHTML = ""
    tavolo.hidden = false
    document.body.style.overflow = "hidden"
    aggiorna()
    mazzoEl.focus()
}

function chiudiTavolo() {
    sessione++
    tavolo.hidden = true
    document.body.style.overflow = ""
    marchio.focus()
}

marchio.addEventListener("click", e => {
    e.preventDefault()
    apriTavolo()
})
mazzoEl.addEventListener("click", avanza)
mazzoEl.addEventListener("keydown", e => {
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); avanza() }
})
document.querySelector("#chiudi").addEventListener("click", chiudiTavolo)
document.addEventListener("keydown", e => {
    if (e.key === "Escape" && !tavolo.hidden) chiudiTavolo()
})