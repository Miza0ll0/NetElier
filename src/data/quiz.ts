export interface QuizQuestion {
  id: string;
  category: string;
  question: string;
  options: string[];
  answer: number;
  explanation: string;
}

export interface QuizSessionQuestion extends QuizQuestion {
  originalId: string;
}

export const quizQuestions: QuizQuestion[] = [
  {
    id: 'q-vlan-brief',
    category: 'VLAN',
    question: 'Quelle commande affiche les VLAN et les ports qui leur sont affectés ?',
    options: ['show vlan brief', 'show interfaces trunk', 'show ip route', 'show running-config'],
    answer: 0,
    explanation:
      'show vlan brief liste les VLAN avec leur nom, leur état et les ports access rattachés. show interfaces trunk sert à vérifier les liens trunk.',
  },
  {
    id: 'q-trunk-mode',
    category: 'Trunk',
    question: 'Quelle commande transforme un port de commutateur en trunk 802.1Q statique ?',
    options: ['switchport mode trunk', 'switchport access vlan 1', 'switchport trunk native vlan 1', 'no shutdown'],
    answer: 0,
    explanation:
      'switchport mode trunk place le port en mode trunk. On configure cette commande dans le mode configuration d’interface.',
  },
  {
    id: 'q-trunk-allowed',
    category: 'Trunk',
    question: 'Quelle commande limite un trunk aux VLAN 10 et 20 ?',
    options: [
      'switchport trunk allowed vlan 10,20',
      'switchport access vlan 10,20',
      'vlan 10,20',
      'switchport mode trunk 10,20',
    ],
    answer: 0,
    explanation:
      'switchport trunk allowed vlan 10,20 remplace la liste des VLAN autorisés sur ce trunk. La variante add 20 ajoute un VLAN à la liste existante.',
  },
  {
    id: 'q-route-table',
    category: 'Routage',
    question: 'Quelle commande affiche la table de routage d’un routeur ?',
    options: ['show ip route', 'show ip interface brief', 'show interfaces status', 'show vlan brief'],
    answer: 0,
    explanation:
      'show ip route affiche les routes connectées (C) et statiques (S) que le routeur utilise pour choisir le prochain saut.',
  },
  {
    id: 'q-static-route',
    category: 'Routage',
    question: 'Comment ajouter une route statique vers 192.168.2.0/24 via 10.0.0.2 ?',
    options: [
      'ip route 192.168.2.0 255.255.255.0 10.0.0.2',
      'ip route 10.0.0.2 255.255.255.0 192.168.2.0',
      'route add 192.168.2.0 10.0.0.2',
      'ip address 192.168.2.0 255.255.255.0 10.0.0.2',
    ],
    answer: 0,
    explanation:
      'La syntaxe est ip route <réseau> <masque> <passerelle>. Ici, la passerelle 10.0.0.2 doit être joignable par une interface connectée du routeur.',
  },
  {
    id: 'q-config-mode',
    category: 'CLI',
    question: 'Dans quel mode faut-il entrer pour créer un VLAN ?',
    options: [
      'Le mode configuration globale, après configure terminal',
      'Le mode utilisateur, directement',
      'Le mode privilégié, avec la commande vlan 10',
      'Le mode configuration d’interface',
    ],
    answer: 0,
    explanation:
      'On passe de enable à configure terminal, puis on tape vlan 10. Le mode configuration globale permet ensuite d’entrer dans le mode configuration du VLAN.',
  },
  {
    id: 'q-no-shutdown',
    category: 'CLI',
    question: 'Que fait la commande no shutdown sur une interface ?',
    options: [
      'Elle active administrativement l’interface.',
      'Elle supprime l’adresse IP de l’interface.',
      'Elle remet le compteur d’erreurs à zéro.',
      'Elle désactive le port.',
    ],
    answer: 0,
    explanation:
      'no shutdown remet l’interface en service. La commande shutdown, à l’inverse, la désactive administrativement.',
  },
  {
    id: 'q-interfaces-trunk',
    category: 'Trunk',
    question: 'Quelle commande vérifie qu’un port est trunk et quels VLAN sont autorisés ?',
    options: ['show interfaces trunk', 'show vlan brief', 'show ip interface brief', 'show version'],
    answer: 0,
    explanation:
      'show interfaces trunk affiche le mode, l’encapsulation, le VLAN natif, les VLAN autorisés et les VLAN actifs sur chaque trunk.',
  },
  {
    id: 'q-inter-vlan',
    category: 'VLAN',
    question: 'Pourquoi deux postes dans deux VLAN différents ne communiquent-ils pas sans routeur ?',
    options: [
      'Les VLAN séparent les domaines de diffusion ; il faut un routage de niveau 3 entre eux.',
      'Parce que leurs adresses MAC sont toujours identiques.',
      'Parce que les câbles Ethernet ne transportent pas les paquets IP.',
      'Parce que le protocole ICMP est désactivé dans les VLAN.',
    ],
    answer: 0,
    explanation:
      'Un VLAN est un domaine de diffusion séparé. Pour passer d’un VLAN à l’autre, il faut un équipement de niveau 3 (routeur ou commutateur de niveau 3) qui route entre les sous-réseaux.',
  },
  {
    id: 'q-ipconfig',
    category: 'Poste',
    question: 'Sur un poste, quelle commande affiche l’adresse IP, le masque et la passerelle ?',
    options: ['ipconfig', 'show ip route', 'show vlan brief', 'configure terminal'],
    answer: 0,
    explanation:
      'ipconfig affiche l’adressage du poste. Vérifier IP, masque et passerelle est souvent la première étape d’un diagnostic.',
  },
  {
    id: 'q-interface-enter',
    category: 'CLI',
    question: 'Quelle commande entre dans la configuration du port Fa0/1 ?',
    options: ['interface fa0/1', 'vlan fa0/1', 'switchport fa0/1', 'enable fa0/1'],
    answer: 0,
    explanation:
      'La commande interface fa0/1, tapée en mode configuration globale, fait passer le prompt en mode configuration d’interface.',
  },
  {
    id: 'q-show-ip-brief',
    category: 'Routage',
    question: 'Quelle commande donne l’état et l’adresse IP de chaque interface d’un routeur ?',
    options: ['show ip interface brief', 'show interfaces trunk', 'show vlan brief', 'ipconfig /all'],
    answer: 0,
    explanation:
      'show ip interface brief résume chaque interface : adresse IP, état administratif et état du protocole. Utile pour repérer une interface down.',
  },
];

function shuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function createQuizSession(count = 8): QuizSessionQuestion[] {
  const selected = shuffle(quizQuestions).slice(0, Math.min(count, quizQuestions.length));
  return selected.map((question) => {
    const indexed = question.options.map((text, index) => ({
      text,
      correct: index === question.answer,
    }));
    const shuffled = shuffle(indexed);
    return {
      ...question,
      originalId: question.id,
      options: shuffled.map((option) => option.text),
      answer: shuffled.findIndex((option) => option.correct),
    };
  });
}
