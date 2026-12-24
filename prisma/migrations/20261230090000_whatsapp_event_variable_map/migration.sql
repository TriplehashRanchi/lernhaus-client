-- An event can send a template written outside this app (in WhatsApp Manager), whose blanks are {{1}}, {{2}}...
--   variableMap: which detail fills each blank, e.g. {"1": "name", "2": "course"} (empty: the template's own names)
ALTER TABLE "WhatsappAutomation"
  ADD COLUMN "variableMap" JSONB;
