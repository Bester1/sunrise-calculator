/* ==================================================================
   Partner IDs. The links are written into the pages from this file,
   so rebuild the pages after changing an ID here. A partner whose ID
   is blank gets no links, so nothing breaks if an account is pending.
   ================================================================== */
window.E27_CONFIG = {
  campaign: 'nightfare',          // The label partners' reports show for our links. Letters, numbers and dashes only

  stay22Aid: 'sunrisecalculator', // Stay22: the "aid" value in any link from your Hub
  viatorPid: 'P00340473',         // Viator: the "pid" value in any link you create (starts with P)
  viatorMcid: '42383',            // Viator: check this matches the "mcid" value in the same link
  discoverCarsId: '',             // Discover Cars: your username (application under review)
  tourRadarPartner: 'partner-traveller-1483259', // TourRadar: the "utm_source" value in any link you share

  contactEmail: '',               // Shown on the press page for corrections and media questions
  trackEndpoint: ''               // Visit and click counter, for example '/api/track'. Blank = off
};
