"use strict"

const API_URL = "https://randomuser.me/api/"
const NAZIONALITA = ["AU", "BR", "CA", "CH", "DE", "DK", "ES", "FI", "FR", "GB", "IE", "IN", "IR", "MX", "NL", "NO", "NZ", "RS", "TR", "UA", "US"]

const form = document.querySelector("#filtri")
const scheda = document.querySelector("#scheda")
const messaggio = document.querySelector("#messaggio")
const selectNat = document.querySelector("#nat")
const pwLen = document.querySelector("#pwLen")
const pwLenOut = document.querySelector("#pwLenOut")
const bottone = form.querySelector("button[type=submit]")

NAZIONALITA.forEach(n => selectNat.add(new Option(n, n)))
pwLen.addEventListener("input", () => { pwLenOut.textContent = pwLen.value })

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]))
const data = d => new Date(d).toLocaleDateString("it-IT", { day: "numeric", month: "long", year: "numeric" })

function costruisciParametri() {
    const params = {}
    if (form.gender.value) params.gender = form.gender.value
    const nats = [...selectNat.selectedOptions].map(o => o.value.toLowerCase())
    if (nats.length) params.nat = nats.join(",")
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
        if (risposta.data.error) throw new Error(risposta.data.error)
        const utente = risposta.data.results[0]
        disegnaScheda(utente)
        const csv = new URLSearchParams({ ...params, seed: risposta.data.info.seed, format: "csv" })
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

const tavolo = document.querySelector("#tavolo")
const mazzoEl = document.querySelector("#mazzo")
const guida = document.querySelector("#guida")
const marchio = document.querySelector("#apri-pacchetto")
const numCarte = document.querySelector("#numCarte")
const numCarteOut = document.querySelector("#numCarteOut")
const bottoneCarte = document.querySelector("#genera-carte")
const VISIBILI = 3

let coda = []
let mazzo = []
let generato = false
let inCaricamento = false
let inErrore = false
let sessione = 0

numCarte.addEventListener("input", () => { numCarteOut.textContent = numCarte.value })

function creaCarta(u) {
    const el = document.createElement("div")
    el.className = "carta"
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

function testoGuida() {
    const c = mazzo[0]
    guida.classList.toggle("errore", inErrore)
    if (inCaricamento) guida.textContent = "Pesco le carte..."
    else if (inErrore) guida.textContent = "Non riesco a pescare le carte. Premi Genera carte per riprovare."
    else if (c) guida.textContent = c.classList.contains("girata") ? "tocca per passare alla prossima" : "tocca per scoprirla"
    else if (generato) guida.textContent = "Utenti finiti, impostare un altro numero"
    else guida.textContent = "Imposta quante carte vuoi e premi Genera carte"
}

// Porta sul tavolo le carte pronte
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
}

async function generaCarte() {
    sessione++
    const mia = sessione
    coda = []
    mazzo = []
    mazzoEl.innerHTML = ""
    generato = true
    inErrore = false
    inCaricamento = true
    bottoneCarte.disabled = true
    testoGuida()
    try {
        const params = costruisciParametri()
        delete params.password
        params.results = numCarte.value
        const r = await axios.get(API_URL, { params })
        if (r.data.error) throw new Error(r.data.error)
        if (mia !== sessione) return
        coda = r.data.results
    } catch (error) {
        console.error("Error fetching random user data:", error)
        if (mia === sessione) inErrore = true
    } finally {
        if (mia === sessione) {
            inCaricamento = false
            bottoneCarte.disabled = false
        }
    }
    if (mia === sessione) aggiorna()
}

function avanza() {
    const c = mazzo[0]
    if (!c) return
    if (!c.classList.contains("girata")) {
        c.classList.add("girata")
        testoGuida()
        return
    }
    mazzo.shift()
    c.style.zIndex = VISIBILI + 1
    c.classList.add("via")
    setTimeout(() => c.remove(), 600)
    aggiorna()
}

function apriTavolo() {
    sessione++
    coda = []
    mazzo = []
    generato = false
    inCaricamento = false
    inErrore = false
    bottoneCarte.disabled = false
    mazzoEl.innerHTML = ""
    tavolo.hidden = false
    document.body.style.overflow = "hidden"
    testoGuida()
    numCarte.focus()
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
bottoneCarte.addEventListener("click", generaCarte)
mazzoEl.addEventListener("click", avanza)
mazzoEl.addEventListener("keydown", e => {
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); avanza() }
})
document.querySelector("#chiudi").addEventListener("click", chiudiTavolo)
document.addEventListener("keydown", e => {
    if (e.key === "Escape" && !tavolo.hidden) chiudiTavolo()
})
