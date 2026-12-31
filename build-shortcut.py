"""Writes Desk.shortcut and Desk Check.shortcut (unsigned) into a folder.
Usage: python3 build-shortcut.py <folder> [address]
Desk reads the calendars and opens the page; Desk Check only shows the lines. guide.html describes the same steps by hand.
They must be signed on a Mac before an iPhone accepts them:
  shortcuts sign --mode anyone --input Desk.shortcut --output signed/Desk.shortcut"""
import os, plistlib, sys, uuid

DAYS_AHEAD = 60
DAY = 16  # NSCalendarUnitDay
NEXT = 1000  # "is in the next"
ISO = [{'Type': 'WFDateFormatVariableAggrandizement', 'WFDateFormatStyle': 'Custom', 'WFDateFormat': "yyyy-MM-dd'T'HH:mm:ssXXX", 'WFISO8601IncludeTime': False}]


class Build:
    def __init__(self):
        self.actions = []

    def add(self, name, **params):
        params['UUID'] = str(uuid.uuid4()).upper()
        self.actions.append({'WFWorkflowActionIdentifier': 'is.workflow.actions.' + name, 'WFWorkflowActionParameters': params})
        return params['UUID']


def out(uid, name): return {'Type': 'ActionOutput', 'OutputUUID': uid, 'OutputName': name}
def var(name): return {'Type': 'Variable', 'VariableName': name}
def iso(token): return {**token, 'Aggrandizements': ISO}
def attach(token): return {'Value': token, 'WFSerializationType': 'WFTextTokenAttachment'}


def text(*parts):
    s, at = '', {}
    for p in parts:
        if isinstance(p, dict):
            at['{%d, 1}' % len(s)] = p
            s += '\ufffc'
        else:
            s += p
    return {'Value': {'string': s, 'attachmentsByRange': at}, 'WFSerializationType': 'WFTextTokenString'}


def find(b, action, rows, sort):
    return b.add(action, WFContentItemSortProperty=sort, WFContentItemSortOrder='Oldest First', WFContentItemFilter={'WFSerializationType': 'WFContentPredicateTableTemplate', 'Value': {
        'WFActionParameterFilterPrefix': 1, 'WFContentPredicateBoundedDate': False, 'WFActionParameterFilterTemplates': rows}})


def dates(op, n): return {'Bounded': True, 'Operator': op, 'Property': 'Start Date', 'Removable': True, 'Values': {'Number': str(n), 'Unit': DAY}}


def lines(b, source, name, details, action):
    """One line per item: detail | detail ... Returns the results of the repeat."""
    group = str(uuid.uuid4()).upper()
    b.add('repeat.each', GroupingIdentifier=group, WFControlFlowMode=0, WFInput=attach(out(source, name)))
    parts = []
    for d in details:
        token = out(b.add(action, WFContentItemPropertyName=d, WFInput=attach(var('Repeat Item'))), d)
        parts += [' | ', iso(token) if d.endswith('Date') else token]
    b.add('gettext', WFTextActionText=text(*parts[1:]))
    return out(b.add('repeat.each', GroupingIdentifier=group, WFControlFlowMode=2), 'Repeat Results')


def shortcut(name, address=None):
    b = Build()
    if address:
        b.add('comment', WFCommentActionText="The text below is Desk's address. Change it here if Desk moves.")
        base = b.add('gettext', WFTextActionText=address, CustomOutputName='Address')
    found = find(b, 'filter.calendarevents', [dates(NEXT, DAYS_AHEAD)], 'Start Date')
    results = lines(b, found, 'Calendar Events', ['Start Date', 'End Date', 'Calendar', 'Title'], 'properties.calendarevents')
    all_ = b.add('text.combine', WFTextSeparator='New Lines', text=attach(results))
    if address:
        enc = b.add('urlencode', WFEncodeMode='Encode', WFInput=text(out(all_, 'Combined Text')))
        link = b.add('gettext', WFTextActionText=text(out(base, 'Address'), '#h=', out(enc, 'URL Encoded Text')))
        b.add('openurl', WFInput=attach(out(link, 'Text')))
    else:
        b.add('showresult', Text=text(out(all_, 'Combined Text')))
    return {'WFWorkflowName': name, 'WFWorkflowActions': b.actions, 'WFWorkflowClientVersion': '1146.14',
            'WFWorkflowMinimumClientVersion': 900, 'WFWorkflowMinimumClientVersionString': '900', 'WFWorkflowHasOutputFallback': False,
            'WFWorkflowIcon': {'WFWorkflowIconGlyphNumber': 61440, 'WFWorkflowIconStartColor': 255},
            'WFWorkflowImportQuestions': [], 'WFWorkflowInputContentItemClasses': [], 'WFWorkflowOutputContentItemClasses': [], 'WFWorkflowTypes': []}


if __name__ == '__main__':
    folder = sys.argv[1]
    address = sys.argv[2] if len(sys.argv) > 2 else 'https://arthur-vst.github.io/dashboard/'
    os.makedirs(folder, exist_ok=True)
    for name, a in (('Desk Check', None), ('Desk', address)):
        with open(os.path.join(folder, name + '.shortcut'), 'wb') as f:
            plistlib.dump(shortcut(name, a), f, fmt=plistlib.FMT_BINARY)
