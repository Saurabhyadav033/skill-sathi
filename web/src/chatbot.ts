import { workers } from './workers'

const stopWords = new Set([
  'a', 'an', 'and', 'can', 'connect', 'do', 'find', 'for', 'have', 'help',
  'hire', 'i', 'in', 'is', 'looking', 'me', 'near', 'need', 'of', 'please',
  'show', 'some', 'the', 'to', 'worker', 'workers', 'with', 'you', 'skill',
  'skills', 'by', 'trade',
])

function findWorkers(query: string) {
  const terms = query
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((term) => term.length > 1 && !stopWords.has(term))
    .map((term) => term.endsWith('s') ? term.slice(0, -1) : term)

  if (terms.length === 0) {
    return 'Tell me a skill, trade, or location to search the sample worker profiles. For example: "Find a refrigerator repair technician."'
  }

  const matches = workers.filter((worker) => {
    const profileText = [
      worker.name,
      worker.role,
      worker.location,
      worker.qualification,
      worker.experience,
      worker.summary,
      ...worker.skills,
    ].join(' ').toLowerCase()

    return terms.every((term) => profileText.includes(term))
  })

  if (matches.length === 0) {
    return 'I couldn’t find a match in the sample profiles. Try electrician, plumber, refrigerator repair technician, carpenter, or painter. These profiles are examples, not live worker listings.'
  }

  return `Here ${matches.length === 1 ? 'is' : 'are'} ${matches.length} sample ${matches.length === 1 ? 'profile' : 'profiles'}:\n${matches
    .map((worker) => `- ${worker.name} - ${worker.role} in ${worker.location}; ${worker.qualification}; ${worker.experience} of experience.`)
    .join('\n')}\nThese are fictional examples, not live worker listings.`
}

export function getAssistantReply(message: string): string {
  const query = message.trim().toLowerCase()

  if (/^(hi|hello|hey|namaste)\b/.test(query)) {
    return 'Hello! I can answer FAQs, guide sign-up, find sample workers by skill, or help workers improve their profiles. What would you like to do?'
  }

  if (/\b(what is skill sathi|what does skill sathi do|about skill sathi|what is this app)\b/.test(query)) {
    return 'Skill Sathi is designed to connect skilled workers with contractors. This preview demonstrates worker profiles; live worker matching and job listings are not connected yet.'
  }

  const asksToSignUp = /\b(register|sign up|create|join|start)\b/.test(query)
  if (/\b(contractor|employer|business)\b/.test(query) && asksToSignUp) {
    return 'Contractors can create an account with an organization name and business type, then complete their profile. On Android, choose "Create contractor profile" from the welcome screen. Web sign-up is not connected yet.'
  }

  if (/\b(worker|workman|tradesperson)\b/.test(query) && asksToSignUp) {
    return 'To get started as a worker, create a worker profile with your name, work category, skills, and experience, then verify your email. On Android, choose "Create worker profile". Web sign-up is not connected yet.'
  }
  if (asksToSignUp) {
    return 'Are you joining as a worker or contractor? Tell me which role and I’ll guide you through the right sign-up steps.'
  }

  if (/\b(job|jobs|vacancy|vacancies|employment|find work)\b/.test(query)) {
    return 'Live job listings are not connected in this preview yet. Workers can prepare a strong profile with an accurate work category, skills, qualifications, and experience so contractors can assess the fit.'
  }

  const profileTerms = /\b(qualification|experience|profile|skills|skill|resume|cv)\b/.test(query)
  const workerSearchTerms = /\b(electrician|tailor|plumber|refrigerator|fridge|carpenter|painter|jaipur|pune|bhopal|lucknow|surat|indore|arjun|meera|rafiq|nikhil|sanjay|pooja|wiring|stitching|repairs)\b/.test(query)
  if (/\b(find|search|hire|looking for)\b/.test(query) || workerSearchTerms) {
    return findWorkers(query)
  }

  if (/\b(sample|demo|real|fictional)\b/.test(query) && /\b(profiles?|workers?|people|data)\b/.test(query)) {
    return 'The worker profiles shown here are fictional examples for demonstration. They are not real people or live worker listings.'
  }

  if (profileTerms) {
    return 'A useful worker profile includes a clear work category, relevant skills, qualifications or certificates, and honest work experience. On Android, open your profile and choose “Edit your profile” to update these details.'
  }

  if (/\b(fee|fees|cost|charge|price|payment)\b/.test(query)) {
    return 'I don’t have verified pricing information for Skill Sathi. Please check the latest information from the app team before making a payment.'
  }

  if (/\b(firebase|login|log in|sign in|account|verify|email)\b/.test(query)) {
    return 'Android account features require the app’s Firebase configuration and email verification. The web experience is currently a preview and does not have connected sign-in.'
  }

  return 'I can help with FAQs, worker or contractor sign-up, sample worker searches, and worker profile tips. Try "How do I create a worker profile?" or "Find a refrigerator repair technician."'
}
