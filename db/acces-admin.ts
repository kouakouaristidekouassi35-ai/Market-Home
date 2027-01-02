import postgres from 'postgres'

/** Secours : ouvre un lien « nouveau mot de passe » pour l'administrateur principal quand il a perdu le sien.
 *  ADMIN_LIEN vaut « empreinte sha256 du jeton @ date de fin ». Le jeton n'est jamais ici ; passé la date, rien ne se fait. */
export async function lienAdmin(url: string, valeur: string) {
  const [, empreinte, fin] = /^([0-9a-f]{64})@(\d{4}-\d\d-\d\dT[\d:.]+Z)$/.exec(valeur) ?? [], reste = Date.parse(fin ?? '') - Date.now()
  if (!empreinte || !(reste > 0) || reste > 864e5) return console.log('Lien administrateur : absent, expiré ou de plus de 24 h, rien à faire')
  const sql = postgres(url, { max: 1, onnotice: () => {} })
  try {
    await sql.begin(async (tx) => {
      const admins = await tx`select u.id, u.email, u.phone, u.status from users u where exists (select 1 from user_roles r where r.user_id = u.id and r.role = 'admin') order by u.created_at`
      const a = admins[0]
      if (!a || a.status !== 'active') return console.log('Lien administrateur : aucun compte actif')
      const neuf = await tx`insert into password_resets(token_hash, user_id, expires_at) values (${empreinte}, ${a.id}, ${fin}) on conflict do nothing returning 1`
      if (neuf.length) await tx`insert into audit_log(action, entity, entity_id) values ('mot_de_passe.secours', 'users', ${a.id})`
      const masque = a.email ? String(a.email).replace(/^(.{2}).*(@.*)$/, '$1***$2') : `téléphone ***${String(a.phone).slice(-2)}`
      console.log(`Lien administrateur : ${neuf.length ? 'prêt' : 'déjà enregistré'}, identifiant ${masque}, ${a.email === process.env.ADMIN_EMAIL ? 'inchangé' : 'modifié'}, ${admins.length} administrateur(s)`)
    })
  } finally { await sql.end() }
}
