"""Rebuild the fictional opening quotes omitted by the Pages close-line endpoint."""
import argparse
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
FIRST_SESSION = '2026-09-14'
HOLD = 2


def fictional_open(close):
    # The original Pages synthetic OHLC generator uses this exact Python rounding.
    return round(close * .995, 2)


def replay_quotes(fixtures):
    if fixtures['fictional'] is not True:
        raise ValueError('public replay requires the fictional fixture set')
    cases = []
    for company_id in range(1, 7):
        company = fixtures['responses'][f'/api/v1/companies/{company_id}']
        if not company['is_sample'] or company['symbol'] != f'99000{company_id}':
            raise ValueError('unexpected public company identity')
        bars = company['market_history']['bars']
        # Two retrospective teaching cases per company. Include both a costly and a helpful skip.
        second_session = '2026-11-09' if company_id == 1 else '2026-10-19'
        for day in (FIRST_SESSION, second_session):
            idx = next(i for i, b in enumerate(bars) if b['trade_date'] == day)
            exit_bar = bars[idx + HOLD]
            cases.append(dict(companyId=company_id, symbol=company['symbol'], decisionDate=day,
                              opening=fictional_open(bars[idx]['close']), exitDate=exit_bar['trade_date'],
                              exitOpen=fictional_open(exit_bar['close'])))
    return dict(schema='fictional-openings-v1', holdSessions=HOLD, cases=cases)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    path = ROOT / 'pages/src/replay-openings.json'
    fixtures = json.loads((path.parent / 'fixtures.json').read_text())
    expected = json.dumps(replay_quotes(fixtures), indent=2, ensure_ascii=False) + '\n'
    if args.check:
        if path.read_text() != expected:
            raise SystemExit('Rebuild with python3 scripts/pages_replay_quotes.py')
        print('Verified the opening and exit quotes of 12 fictional cases.')
    else:
        path.write_text(expected)
