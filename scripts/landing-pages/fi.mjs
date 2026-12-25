// scripts/landing-pages/fi.mjs
// Finnish landing pages, aligned key by key to he.mjs.

export default {
  "shabbat-clock-electric-gate": {
    "label": "Sapattiajastin sähköportille",
    "aboutName": "sapattiajastin",
    "mentionsName": "sapatti",
    "eyebrow": "WIFIGATEn ajastetut tapahtumat",
    "title": "Sapattiajastin sähköportille: sapattina ei tarvitse koskea mihinkään",
    "heroLead": "Määritä sovelluksessa etukäteen, milloin portti pysyy auki, esimerkiksi jo ennen sapatin alkua ja vielä sen päätyttyä, ja aikataulu toistuu itsestään joka viikko. Itse sapattina kenenkään ei tarvitse painaa kaukosäädintä, avata sovellusta tai koskea painikkeeseen.",
    "highlights": [
      {
        "icon": "clock",
        "title": "Määritä kerran, toimii joka sapatti",
        "text": "Merkitse perjantaille ja lauantaille vihreä ”Portti auki” -tapahtuma, ja se toistuu itsestään joka viikko. Aikataulu on tallennettu portin WIFIGATE-ohjaimeen ja toimii siellä, ei kenenkään puhelimessa."
      },
      {
        "icon": "calendar",
        "title": "Myös juhlapyhille, etukäteen",
        "text": "Juhlapyhä alkaa illalla, kuten sapatti, joten lisää sille kertaluonteiset tapahtumat etukäteen, enintään 90 päivää eteenpäin: juhlapyhän aattona keskiyöhön asti ja itse juhlapäivänä keskiyöstä siihen asti, kun juhla on jo päättynyt. Näin saat aikatauluun roš hašanan, jom kippurin, sukkotin, simhat toran, pesahin ja šavuotin, ja jokainen tällainen tapahtuma poistuu itsestään, kun sen päivä on ohi."
      },
      {
        "icon": "gate",
        "title": "Ei erillistä sapattiajastinta sähkökeskukseen",
        "text": "Sähkökeskukseen tai portin ohjauskeskuksen viereen ei tarvita lisäajastinta, eikä aikojen muuttamiseen tarvita asentajaa. Ajastus on valmiina WIFIGATEssa, samassa järjestelmässä, jolla avaat portin puhelimella arkisin. Asettamiesi aikojen ulkopuolella portti toimii normaalisti."
      }
    ],
    "intro": {
      "title": "Mikä on sähköportin sapattiajastin?",
      "text": "Sähköportin sapattiajastin on aikataulu, joka pitää portin auki tai kiinni kiinteinä aikoina sapattina ja juhlapyhinä, jotta sisään ja ulos voi kulkea, ilman että kenenkään tarvitsee avata porttia. WIFIGATEssa aikataulu on valmiina ohjaimessa, joka kytketään portin nykyiseen ohjauskeskukseen: määrität sovelluksessa etukäteen enintään 50 tapahtumaa 10 minuutin askelin, ja ohjain suorittaa ne itse, ilman nettiyhteyttä portilla ja ilman kuukausitilausta. Erillistä ”sapattitila”-kytkintä ei ole: ajastin määritetään sovelluksen ”Ajastetut tapahtumat” -näkymässä."
    },
    "steps": {
      "title": "Näin määrität sapattiajastimen sähköportille",
      "items": [
        "Portin luona ylläpitäjä avaa sovelluksessa ”Ajastetut tapahtumat” -näkymän ja valitsee perjantain.",
        "Valitse vihreä, ”Portti auki”, merkitse tapahtuma avausajasta keskiyöhön (24:00) ja tallenna.",
        "Valitse lauantai ja jälleen vihreä, merkitse tapahtuma, joka alkaa kello 00:00 ja päättyy vasta sapatin päätyttyä, ja tallenna. Jälkimmäinen tapahtuma alkaa keskiyöllä heti, kun edellinen päättyy, joten portti pysyy auki yhtäjaksoisesti. Molemmat toistuvat itsestään joka viikko.",
        "Lisää juhlapyhälle kaksi kertaluonteista tapahtumaa, enintään 90 päivää eteenpäin: aatolle avausajasta keskiyöhön ja itse juhlapäivälle kello 00:00 alkaen siihen asti, kun juhla on päättynyt."
      ],
      "note": "Ajat asetetaan 10 minuutin askelin. Jos sapatti päättyy paikkakunnallasi vasta keskiyön jälkeen, lisää tapahtuma myös sunnuntaille kello 00:00 alkaen."
    },
    "benefitsTitle": "Mitä WIFIGATEn sapattiajastin tuo portillesi",
    "benefits": [
      {
        "icon": "calendar-clock",
        "title": "Määritä kerran. Toimii joka sapatti.",
        "text": "Merkitse perjantaille ja lauantaille vihreät ”Portti auki” -tapahtumat, ja portin WIFIGATE-ohjain suorittaa ne itse joka viikko.",
        "tags": [
          "Enintään 50 tapahtumaa",
          "10 minuutin askelin"
        ],
        "visual": {
          "type": "schedule",
          "heading": "Portti auki sapattina",
          "status": "Viikoittain",
          "rows": [
            {
              "day": "Perjantai",
              "range": "16:00–24:00"
            },
            {
              "day": "Lauantai",
              "range": "00:00–20:00"
            }
          ]
        }
      },
      {
        "icon": "lock-open",
        "title": "Sisään ja ulos sapattina. Mihinkään ei tarvitse koskea.",
        "text": "Sapattina portti pysyy auki asettaminasi aikoina, eikä kenenkään tarvitse avata sitä.",
        "tags": [
          "Ei kaukosäädintä",
          "Ei puhelinta",
          "Ei painiketta"
        ]
      },
      {
        "icon": "calendar-check",
        "title": "Ajasta juhlapyhät etukäteen",
        "text": "Lisää kertaluonteiset tapahtumat juhlapyhän aatolle ja itse juhlapäivälle, enintään 90 päivää eteenpäin, ja jokainen tapahtuma poistuu itsestään, kun sen päivä on ohi.",
        "tags": [
          "Enintään 90 päivää",
          "Roš hašana",
          "Pesah"
        ]
      },
      {
        "icon": "clock",
        "title": "Muuta aikoja sovelluksessa. Ilman asentajaa.",
        "text": "Kun vuodenaika vaihtuu, päivitä ajat ”Ajastetut tapahtumat” -näkymässä ja tallenna.",
        "tags": [
          "Ylläpitäjä",
          "Portin luona"
        ]
      },
      {
        "icon": "lock",
        "title": "Lukitse portti kiinteinä aikoina, esimerkiksi yöksi",
        "text": "Punainen ”Portti kiinni” -tapahtuma pitää portin kiinni asettaminasi aikoina, ja vihreä tapahtuma pitää sen auki.",
        "tags": [
          "Punainen tapahtuma",
          "Vihreä tapahtuma"
        ]
      },
      {
        "icon": "smartphone",
        "title": "Arkisin: puhelin, kaukosäädin tai painike",
        "text": "Asettamiesi aikojen ulkopuolella portti toimii normaalisti ja avautuu puhelimella, kaukosäätimellä tai painikkeella.",
        "tags": [
          "Tapahtumien ulkopuolella",
          "Nykyiset kaukosäätimet"
        ]
      },
      {
        "icon": "gate",
        "title": "Kytketään nykyiseen porttiin tai puomiin",
        "text": "WIFIGATE kytketään portin tai puomin nykyiseen ohjauskeskukseen, joten erillistä sapattiajastinta sähkökeskukseen ei tarvita.",
        "tags": [
          "Sähköportti",
          "Pysäköintipuomi"
        ]
      },
      {
        "icon": "sim-off",
        "title": "Ei SIM-korttia, ei nettiyhteyttä portilla eikä kuukausitilausta",
        "text": "Portilla tarvitaan vain sähkö, puhelin muodostaa yhteyden suoraan ohjaimeen, ja maksat ohjaimesta vain kerran.",
        "tags": [
          "Vain sähkö",
          "Kertamaksu"
        ]
      }
    ],
    "facts": {
      "title": "WIFIGATEn sapattiajastin lyhyesti",
      "rows": [
        {
          "label": "Tapahtumat",
          "value": "Enintään 50 yhteensä, viikoittaisia ja kertaluonteisia"
        },
        {
          "label": "Ajastuksen tarkkuus",
          "value": "10 minuuttia"
        },
        {
          "label": "Juhlapyhät",
          "value": "Kertaluonteiset tapahtumat juhlapyhän aatolle ja itse juhlapäivälle, enintään 90 päivää eteenpäin"
        },
        {
          "label": "Auki tai kiinni",
          "value": "Vihreä tapahtuma pitää portin auki, punainen tapahtuma pitää sen kiinni"
        },
        {
          "label": "Missä aikataulu on",
          "value": "Tallennettu portin WIFIGATE-ohjaimeen ja toimii siellä"
        },
        {
          "label": "Mitä portilla tarvitaan",
          "value": "Vain sähkö, ei SIM-korttia, reititintä eikä nettiyhteyttä"
        },
        {
          "label": "Aikojen muuttaminen",
          "value": "Sovelluksella portin luona, ilman asentajaa"
        },
        {
          "label": "Sähkökatkon jälkeen",
          "value": "Aikataulu säilyy, ja tapahtumat toimivat taas, kun mikä tahansa puhelin muodostaa yhteyden porttiin"
        },
        {
          "label": "Maksu",
          "value": "Kerran ohjaimesta, ei kuukausitilausta"
        }
      ]
    },
    "updatedLabel": "Viimeksi päivitetty: {date}",
    "faqTitle": "Usein kysyttyä sähköportin sapattiajastimesta",
    "seoTitle": "Sapattiajastin sähköportille ja puomille | WIFIGATE",
    "seoDescription": "Sapattiajastin sähköportille ja puomille: aseta sapatin ja juhlapyhien ajat etukäteen, ja portti pysyy auki itsestään. Ei SIM-korttia eikä kuukausitilausta.",
    "imageAlt": "Sähköportti ja pysäköintipuomi asuinalueen sisäänkäynnillä ennen auringonlaskua",
    "faq": [
      {
        "question": "Pitääkö sapattina koskea puhelimeen, kaukosäätimeen tai painikkeeseen?",
        "answer": "Ei. Aikataulu on tallennettu portin WIFIGATE-ohjaimeen ja toimii siellä, joten sapattina kenenkään ei tarvitse avata sovellusta, painaa kaukosäädintä tai koskea painikkeeseen. Sähkökatkon vaikutuksesta kerrotaan erillisessä kysymyksessä alempana."
      },
      {
        "question": "Onko sähköportin sapattiajastimen käyttö sallittua?",
        "answer": "WIFIGATE ei anna halakhisia ratkaisuja eikä esitä halakhista hyväksyntää. Teknisesti ajat asetetaan ennen sapattia, ja itse sapattina aikataulu toimii ohjaimessa, ilman että kukaan tekee mitään. Omaa porttiasi koskevissa halakhisissa kysymyksissä, esimerkiksi portin antureista tai sen läpi kulkemisesta, kannattaa kääntyä rabbin puoleen."
      },
      {
        "question": "Voiko portin ajastaa myös juhlapyhille?",
        "answer": "Kyllä. Juhlapyhä alkaa illalla, kuten sapatti, joten lisää kertaluonteinen tapahtuma aatolle keskiyöhön asti ja kertaluonteinen tapahtuma itse juhlapäivälle keskiyöstä alkaen, enintään 90 päivää eteenpäin. Kukin tällainen tapahtuma toimii vain omana päivänään. Jälkimmäinen tapahtuma alkaa keskiyöllä heti, kun edellinen päättyy, joten portti pysyy auki yhtäjaksoisesti. Jos juhlapyhä kestää kaksi päivää, kuten roš hašana, tai on heti ennen sapattia tai sen jälkeen, aikataulu kootaan samalla tavalla, päivä kerrallaan. Kertaluonteinen tapahtuma ei voi mennä päällekkäin saman päivän viikoittaisen tapahtuman kanssa, joten se kattaa vain ne tunnit, joita viikoittainen tapahtuma ei kata."
      },
      {
        "question": "Mukautuuko portti itsestään sapatin alkamisaikoihin?",
        "answer": "Ei. WIFIGATE ei laske kynttilöiden sytyttämisen eikä sapatin päättymisen aikoja: asettamasi ajat pysyvät samoina joka viikko, kunnes muutat niitä. Esimerkiksi Jerusalemissa kynttilät sytytetään talvella noin kello 16:00 ja kesällä noin kello 19:10, joten päivitä ajat vuodenajan vaihtuessa tai aseta etukäteen väljä aikaväli, joka sopii koko vuodelle."
      },
      {
        "question": "Mitä tapahtuu sähkökatkon sattuessa?",
        "answer": "Aikataulu on tallennettu WIFIGATE-ohjaimeen, eikä se katoa. Ohjaimessa ei ole kelloparistoa, joten sähköjen palattua tapahtumat eivät toimi ennen kuin jokin puhelin muodostaa sovelluksella yhteyden porttiin ja asettaa kellonajan. Siihen asti portti toimii normaalisti, eikä sitä pidetä auki, vaikka sähköt olisivat katkenneet kesken sapatin. Jos sähkökatko on ollut ennen sapattia, jonkun kannattaa muodostaa yhteys porttiin ennen sapatin alkua."
      },
      {
        "question": "Mitä tapahtuu, kun siirrytään kesä- tai talviaikaan?",
        "answer": "WIFIGATE-ohjain saa kellonajan ja tiedon kesä- tai talviaikaan siirtymisestä puhelimilta, jotka muodostavat siihen yhteyden. Ennen kuin jokin puhelin muodostaa yhteyden siirtymän jälkeen, tapahtumat voivat toimia tunnin liian aikaisin tai liian myöhään. Israelissa kesäaikaan siirrytään perjantaina varhain aamulla, joten jonkun kannattaa sinä päivänä avata portti sovelluksella ennen sapattia."
      },
      {
        "question": "Voiko portin avata sovelluksella ajastetun tapahtuman aikana?",
        "answer": "Ei. Tapahtuman aikana sovelluksen avauskomennot hylätään, ja portti pysyy asetetussa tilassa. WIFIGATE-ohjaimen huoltopainike ohittaa tapahtuman esimerkiksi hätätilanteessa. Tapahtumien ulkopuolella portti toimii normaalisti."
      },
      {
        "question": "Voiko portin myös lukita kiinteinä aikoina, esimerkiksi yöksi?",
        "answer": "Kyllä. Punainen ”Portti kiinni” -tapahtuma pitää portin kiinni asettaminasi aikoina, ja vihreä tapahtuma pitää sen auki. Tapahtumat eivät voi mennä päällekkäin, joten jaa vuorokausi aikoihin, jolloin portti on auki, ja aikoihin, jolloin se on kiinni. Tapahtumia voi olla enintään 50 yhteensä."
      },
      {
        "question": "Voiko sen asentaa nykyiseen porttiin tai puomiin?",
        "answer": "Kyllä. WIFIGATE kytketään nykyisen portin tai puomin ohjauskeskukseen, joten erillistä ajastinta sähkökeskukseen ei tarvita, ja tapahtumien ulkopuolella portti toimii edelleen kaukosäätimillä ja painikkeella. Jos haluat tarkistaa, sopiiko se ohjauskeskukseesi, lähetä meille portin tiedot WhatsAppissa."
      },
      {
        "question": "Tarvitaanko portilla SIM-korttia, reititintä tai nettiyhteyttä?",
        "answer": "Ei. Aikataulu on tallennettu portin WIFIGATE-ohjaimeen ja toimii siellä ilman nettiä, SIM-korttia ja reititintä. Puhelin muodostaa yhteyden suoraan ohjaimeen, joten tapahtumat määritetään portin luona."
      },
      {
        "question": "Kenelle portin sapattiajastin sopii?",
        "answer": "Kerrostaloille ja taloyhtiöiden hallituksille, isännöintiyrityksille, asuinalueille ja yhdyskunnille, joilla on sähköportti tai pysäköintipuomi, synagogille ja laitoksille sekä kaikille kohteille, joissa portin pitää pysyä auki sapattina ja juhlapyhinä. Taloyhtiössä ajoista kannattaa sopia asukkaiden tai hallituksen kanssa."
      },
      {
        "question": "Mitä se maksaa? Onko kuukausimaksua?",
        "answer": "Maksat WIFIGATE-ohjaimesta vain kerran, ilman kuukausitilausta ja toistuvaa veloitusta, ja ajastetut tapahtumat sisältyvät hintaan. Pyydä tarjous lähettämällä meille viesti WhatsAppissa."
      }
    ]
  }
};
