import type { Locale } from '../i18n.ts';
import type { StepText } from './lessons.ts';

type Texts = Record<Locale, readonly StepText[]>;

export const PORTES_TEXTS: Texts = {
  en: [
    {
      title: 'The board',
      text: 'You are White. Your checkers go from point 24 down to point 1, and the arrows show the way. Black goes in the opposite direction. Bring all 15 checkers into your home, points 6 to 1, and then take them off the board. The first to take off all of them wins.',
    },
    {
      title: 'Moving and making doors',
      text: 'Each die moves one checker. Two or more of your checkers on a point make a door, which Black cannot enter. Play this 3 and 1 so that you make a door on point 5.',
      done: 'You now hold points 5, 6 and 8, and Black has a harder way home.',
    },
    {
      title: 'Blocked points',
      text: 'You cannot land on a point with two or more black checkers. With both dice on one checker, each step must land on an open point. Bring the checker from 24 to 14 with this 6 and 4.',
      done: 'The 6 was blocked, so the 4 had to come first.',
    },
    {
      title: 'Hitting',
      text: 'A single checker is not safe. If you land on it, it goes to the bar in the middle. Black has a single checker on your point 4. Hit it, and make a door there at once.',
      done: 'The black checker is on the bar and must start its way again.',
    },
    {
      title: 'Coming in from the bar',
      text: 'Now one of your checkers is on the bar. It must come in before anything else may move: a 6 brings it to point 19, a 1 to point 24. With this 4 and 3, the 4 is blocked. Enter with the 3 and then play the 4.',
      done: 'If no die lets a checker in, the whole turn is lost.',
    },
    {
      title: 'Use as many dice as you can',
      text: 'You must play both dice if there is a way to do it. If only one of the two can be played, it must be the larger one. A double is played four times. Here you can play the 6 or the 5, but not both.',
      done: 'The board let you play only the 6, because it is the larger die.',
    },
    {
      title: 'Bearing off',
      text: 'When all your remaining checkers are in your home, you may take them off. A 6 takes one from point 6, a 5 from point 5. Take off two checkers.',
      done: 'If one of your checkers is hit later, it must come home before you go on.',
    },
    {
      title: 'Large dice at the end',
      text: 'A die that is larger than needed takes off a checker from your highest point, but only when nothing is behind it. You have no checkers on 6 and 5, so this roll takes off checkers from point 4.',
      done: 'With smaller dice you would have to move inside your home.',
    },
    {
      title: 'What a win is worth',
      text: 'A win counts 1 point. It counts 2 points, a double, if the loser has not taken off a single checker, as could happen to Black here. The winner starts the next game. In some houses, a checker that hits inside its own home must stay there for that turn. You can choose this rule for a new match.',
    },
  ],
  el: [
    {
      title: 'Το ταμπλό',
      text: 'Παίζεις με τα Λευκά. Τα πούλια σου πηγαίνουν από τη θέση 24 προς τη θέση 1, όπως δείχνουν τα βέλη. Τα Μαύρα πηγαίνουν αντίθετα. Φέρε και τα 15 πούλια στην περιοχή σου, στις θέσεις 6 έως 1, και μετά μάζεψέ τα. Κερδίζει όποιος τα μαζέψει όλα πρώτος.',
    },
    {
      title: 'Κινήσεις και πόρτες',
      text: 'Κάθε ζάρι κινεί ένα πούλι. Δύο ή περισσότερα πούλια σου στην ίδια θέση κάνουν πόρτα, και τα Μαύρα δεν μπορούν να πατήσουν εκεί. Παίξε το 3 και 1 έτσι ώστε να κάνεις πόρτα στη θέση 5.',
      done: 'Τώρα κρατάς τις θέσεις 5, 6 και 8, και τα Μαύρα περνούν πιο δύσκολα.',
    },
    {
      title: 'Κλειστές θέσεις',
      text: 'Δεν μπορείς να πατήσεις σε θέση με δύο ή περισσότερα μαύρα πούλια. Όταν παίζεις και τα δύο ζάρια με ένα πούλι, κάθε βήμα πρέπει να πατά σε ανοιχτή θέση. Φέρε το πούλι από το 24 στο 14 με αυτό το 6 και 4.',
      done: 'Το 6 ήταν κλειστό, οπότε έπρεπε να παιχτεί πρώτα το 4.',
    },
    {
      title: 'Χτύπημα',
      text: 'Ένα μόνο του πούλι δεν είναι ασφαλές. Αν πατήσεις πάνω του, πηγαίνει στη μπάρα, στη μέση. Τα Μαύρα έχουν ένα μόνο πούλι στη δική σου θέση 4. Χτύπα το και κάνε αμέσως πόρτα εκεί.',
      done: 'Το μαύρο πούλι είναι στη μπάρα και πρέπει να ξεκινήσει από την αρχή.',
    },
    {
      title: 'Είσοδος από τη μπάρα',
      text: 'Τώρα ένα δικό σου πούλι είναι στη μπάρα. Πρέπει να μπει πριν κινηθεί οτιδήποτε άλλο: με 6 μπαίνει στη θέση 19, με 1 στη θέση 24. Σε αυτή τη ζαριά το 4 είναι κλειστό. Μπες με το 3 και μετά παίξε το 4.',
      done: 'Αν κανένα ζάρι δεν βάζει το πούλι μέσα, χάνεις όλη τη σειρά σου.',
    },
    {
      title: 'Παίξε όσα ζάρια μπορείς',
      text: 'Πρέπει να παίξεις και τα δύο ζάρια, αν υπάρχει τρόπος. Αν παίζεται μόνο ένα από τα δύο, πρέπει να είναι το μεγαλύτερο. Οι διπλές παίζονται τέσσερις φορές. Εδώ παίζεται ή το 6 ή το 5, αλλά όχι και τα δύο.',
      done: 'Το ταμπλό σε άφησε να παίξεις μόνο το 6, γιατί είναι το μεγαλύτερο ζάρι.',
    },
    {
      title: 'Μάζεμα',
      text: 'Όταν όλα τα πούλια που σου μένουν είναι στην περιοχή σου, μπορείς να τα μαζεύεις. Το 6 μαζεύει ένα από τη θέση 6, το 5 από τη θέση 5. Μάζεψε δύο πούλια.',
      done: 'Αν αργότερα χτυπηθεί ένα πούλι σου, πρέπει πρώτα να γυρίσει στην περιοχή σου.',
    },
    {
      title: 'Μεγάλα ζάρια στο τέλος',
      text: 'Ένα ζάρι μεγαλύτερο από όσο χρειάζεται μαζεύει πούλι από την πιο ψηλή σου θέση, αλλά μόνο αν δεν υπάρχει άλλο πιο πίσω. Δεν έχεις πούλια στο 6 και στο 5, οπότε αυτή η ζαριά μαζεύει από τη θέση 4.',
      done: 'Με μικρότερα ζάρια θα έπρεπε να κινηθείς μέσα στην περιοχή σου.',
    },
    {
      title: 'Πόσο μετρά η νίκη',
      text: 'Η νίκη μετρά 1 πόντο. Μετρά 2 πόντους, διπλή, αν ο χαμένος δεν έχει μαζέψει ούτε ένα πούλι, όπως μπορεί να πάθουν εδώ τα Μαύρα. Ο νικητής αρχίζει την επόμενη παρτίδα. Σε μερικά σπίτια, το πούλι που χτυπά μέσα στη δική του περιοχή μένει εκεί για εκείνη τη σειρά. Μπορείς να διαλέξεις αυτόν τον κανόνα σε έναν νέο αγώνα.',
    },
  ],
};

export const PLAKOTO_TEXTS: Texts = {
  en: [
    {
      title: 'The start',
      text: 'In Plakoto all 15 checkers start together on your point 24. You go down to point 1, and Black goes in the opposite direction. As in Portes, you bring all checkers home and then take them off. The difference is that nobody is hit here.',
    },
    {
      title: 'The first turn',
      text: 'You may play any checker with any die. Play this 5 and 3 as you like.',
      done: 'You can bring one checker further, or two checkers a little.',
    },
    {
      title: 'Pinning',
      text: 'If you land on a single black checker, you pin it. It stays under yours and cannot move until you leave. Black has a single checker on your point 12. Pin it with two checkers.',
      done: 'The cross marks a pinned checker. With two checkers on top, you can also move one of them away later.',
    },
    {
      title: 'What is closed',
      text: 'Two black checkers close a point, as in Portes. So does a single black checker that pins one of yours. Here your checker on 10 is pinned: it cannot move, and you cannot land there. Play this 6 and 3.',
      done: 'Your checker on 10 has to wait until Black leaves.',
    },
    {
      title: 'The mother',
      text: 'The last checker on its starting point is called the mother. If you pin it and you have nothing left on your own start, you win 2 points at once. The black mother is on your point 1. Pin it.',
      done: 'That is a win for 2 points. So never leave your own mother alone when Black can reach it.',
    },
    {
      title: 'When the start is not empty yet',
      text: 'Here White has pinned the black mother, but still has checkers on 24. The game goes on. White wins as soon as all of them have left the start and the pin still holds. If Black pins the white mother as well, the game is a draw and nobody gets points.',
    },
    {
      title: 'Bearing off',
      text: 'You take checkers off as in Portes, when all that remain are in your home. A win counts 1 point, or 2 if the loser has taken off nothing. Some houses do not let you take off checkers while one of yours is pinned in your home. Play this double 5 and take off four checkers.',
      done: 'A double is played four times, so four checkers left point 5 at once.',
    },
  ],
  el: [
    {
      title: 'Η αρχή',
      text: 'Στο πλακωτό και τα 15 πούλια ξεκινούν μαζί από τη θέση σου 24. Εσύ κατεβαίνεις προς τη θέση 1 και τα Μαύρα πηγαίνουν αντίθετα. Όπως και στις πόρτες, φέρνεις όλα τα πούλια στην περιοχή σου και μετά τα μαζεύεις. Η διαφορά είναι ότι εδώ κανείς δεν χτυπά.',
    },
    {
      title: 'Η πρώτη κίνηση',
      text: 'Μπορείς να παίξεις όποιο πούλι θέλεις με όποιο ζάρι θέλεις. Παίξε το 5 και 3 όπως σου αρέσει.',
      done: 'Μπορείς να πας ένα πούλι πιο μακριά ή δύο πούλια από λίγο.',
    },
    {
      title: 'Πλάκωμα',
      text: 'Αν πατήσεις πάνω σε ένα μόνο του μαύρο πούλι, το πλακώνεις. Μένει κάτω από το δικό σου και δεν κινείται μέχρι να φύγεις. Τα Μαύρα έχουν ένα μόνο πούλι στη δική σου θέση 12. Πλάκωσέ το με δύο πούλια.',
      done: 'Ο σταυρός δείχνει το πλακωμένο πούλι. Με δύο πούλια από πάνω, μπορείς αργότερα να πάρεις το ένα.',
    },
    {
      title: 'Τι είναι κλειστό',
      text: 'Δύο μαύρα πούλια κλείνουν μια θέση, όπως στις πόρτες. Την κλείνει και ένα μόνο μαύρο πούλι, αν πλακώνει δικό σου. Εδώ το πούλι σου στο 10 είναι πλακωμένο: δεν κινείται, και δεν μπορείς να πατήσεις εκεί. Παίξε το 6 και 3.',
      done: 'Το πούλι σου στο 10 πρέπει να περιμένει μέχρι να φύγουν τα Μαύρα.',
    },
    {
      title: 'Η μάνα',
      text: 'Το τελευταίο πούλι στη θέση της αρχής λέγεται μάνα. Αν την πλακώσεις και δεν έχεις πια πούλια στη δική σου αρχή, κερδίζεις αμέσως 2 πόντους. Η μάνα των Μαύρων είναι στη δική σου θέση 1. Πλάκωσέ την.',
      done: 'Κέρδισες 2 πόντους. Γι’ αυτό μην αφήνεις ποτέ τη δική σου μάνα μόνη, όταν τα Μαύρα μπορούν να τη φτάσουν.',
    },
    {
      title: 'Όταν η αρχή δεν έχει αδειάσει',
      text: 'Εδώ τα Λευκά έχουν πλακώσει τη μάνα των Μαύρων, αλλά έχουν ακόμη πούλια στο 24. Το παιχνίδι συνεχίζεται. Τα Λευκά κερδίζουν μόλις φύγουν όλα από την αρχή, αν η μάνα είναι ακόμη πλακωμένη. Αν τα Μαύρα πλακώσουν κι αυτά τη λευκή μάνα, η παρτίδα είναι ισόπαλη και κανείς δεν παίρνει πόντους.',
    },
    {
      title: 'Μάζεμα',
      text: 'Μαζεύεις όπως στις πόρτες, όταν όσα πούλια μένουν είναι στην περιοχή σου. Η νίκη μετρά 1 πόντο, ή 2 αν ο χαμένος δεν έχει μαζέψει τίποτα. Σε μερικά σπίτια δεν επιτρέπεται να μαζεύεις όσο έχεις πλακωμένο πούλι στην περιοχή σου. Παίξε αυτές τις πεντάρες και μάζεψε τέσσερα πούλια.',
      done: 'Οι διπλές παίζονται τέσσερις φορές, οπότε έφυγαν μαζί τέσσερα πούλια από τη θέση 5.',
    },
  ],
};

export const FEVGA_TEXTS: Texts = {
  en: [
    {
      title: 'Both in the same direction',
      text: 'In Fevga all 15 checkers start on your point 24, and Black starts in the opposite corner, on your point 12. Both players go around the board in the same direction. Your home is again points 6 to 1. Nobody is hit or pinned.',
    },
    {
      title: 'The first checker',
      text: 'At the beginning you may move only one checker. The others wait until it has passed the start of Black, so until it is on point 11 or lower. Play this 6 and 4.',
      done: 'Your first checker is on 14 and must go on alone.',
    },
    {
      title: 'Passing the start of Black',
      text: 'A single black checker closes a point in Fevga, and here Black still holds point 12. Bring your first checker past it with this 4 and 2.',
      done: 'The 2 was blocked at first. Now all your checkers may move.',
    },
    {
      title: 'One checker is enough',
      text: 'Because one checker holds a point, spread your checkers instead of stacking them. Black holds your points 6, 5 and 4. Bring one checker to point 3 with this 5 and 3.',
      done: 'With 3 and then 5, your checker found the way around.',
    },
    {
      title: 'Six in a row',
      text: 'Six points in a row are a wall that nobody can pass, because no die is larger than 6. Complete a wall from 11 to 6 with this 6 and 1.',
      done: 'The black checkers on your point 12 cannot get through until you open the wall.',
    },
    {
      title: 'Walls that are not allowed',
      text: 'You may not hold all six points where you start, 24 to 19. Here White holds five of them, and the board will not let you take 19 as well. You also may not complete a wall directly in front of Black while all 15 black checkers are still on one point. You can switch off both rules for a new match.',
    },
    {
      title: 'Bearing off',
      text: 'You take checkers off as in Portes. A win counts 1 point, or 2 if the loser has taken off nothing. You have already taken off five checkers. Take off two more.',
      done: 'The 6 took off a checker from 5, your highest point. Now you know all three games of tavli.',
    },
  ],
  el: [
    {
      title: 'Και οι δύο προς την ίδια κατεύθυνση',
      text: 'Στη φεύγα και τα 15 πούλια ξεκινούν από τη θέση σου 24, και τα Μαύρα από την απέναντι γωνία, τη δική σου θέση 12. Και οι δύο παίκτες γυρίζουν το ταμπλό προς την ίδια κατεύθυνση. Η περιοχή σου είναι πάλι οι θέσεις 6 έως 1. Κανείς δεν χτυπά και κανείς δεν πλακώνει.',
    },
    {
      title: 'Το πρώτο πούλι',
      text: 'Στην αρχή μπορείς να κινήσεις μόνο ένα πούλι. Τα άλλα περιμένουν μέχρι να περάσει την αρχή των Μαύρων, δηλαδή να φτάσει στη θέση 11 ή πιο χαμηλά. Παίξε το 6 και 4.',
      done: 'Το πρώτο σου πούλι είναι στο 14 και πρέπει να συνεχίσει μόνο του.',
    },
    {
      title: 'Πέρασε την αρχή των Μαύρων',
      text: 'Στη φεύγα ένα μόνο μαύρο πούλι κλείνει μια θέση, και εδώ τα Μαύρα κρατούν ακόμη τη θέση 12. Πέρασε το πρώτο σου πούλι από εκεί με αυτό το 4 και 2.',
      done: 'Το 2 στην αρχή ήταν κλειστό. Τώρα μπορούν να κινηθούν όλα σου τα πούλια.',
    },
    {
      title: 'Ένα πούλι αρκεί',
      text: 'Αφού ένα πούλι κρατά μια θέση, άπλωσε τα πούλια σου αντί να τα στοιβάζεις. Τα Μαύρα κρατούν τις θέσεις σου 6, 5 και 4. Φέρε ένα πούλι στη θέση 3 με αυτό το 5 και 3.',
      done: 'Με το 3 και μετά το 5, το πούλι σου βρήκε τον δρόμο.',
    },
    {
      title: 'Έξι στη σειρά',
      text: 'Έξι θέσεις στη σειρά είναι τοίχος που δεν τον περνά κανείς, γιατί κανένα ζάρι δεν είναι πάνω από 6. Κλείσε τον τοίχο από το 11 έως το 6 με αυτό το 6 και 1.',
      done: 'Τα μαύρα πούλια στη θέση σου 12 δεν περνούν μέχρι να ανοίξεις τον τοίχο.',
    },
    {
      title: 'Τοίχοι που δεν επιτρέπονται',
      text: 'Δεν μπορείς να κρατάς και τις έξι θέσεις όπου ξεκινάς, 24 έως 19. Εδώ τα Λευκά κρατούν τις πέντε, και το ταμπλό δεν θα σε αφήσει να πάρεις και το 19. Επίσης δεν μπορείς να κλείσεις τοίχο ακριβώς μπροστά στα Μαύρα, όσο και τα 15 πούλια τους είναι ακόμη σε μία θέση. Σε έναν νέο αγώνα μπορείς να βγάλεις και τους δύο κανόνες.',
    },
    {
      title: 'Μάζεμα',
      text: 'Μαζεύεις όπως στις πόρτες. Η νίκη μετρά 1 πόντο, ή 2 αν ο χαμένος δεν έχει μαζέψει τίποτα. Έχεις ήδη μαζέψει πέντε πούλια. Μάζεψε άλλα δύο.',
      done: 'Το 6 μάζεψε πούλι από το 5, την πιο ψηλή σου θέση. Τώρα ξέρεις και τα τρία παιχνίδια του ταβλιού.',
    },
  ],
};
