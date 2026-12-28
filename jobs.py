"""Russian management vacancies from public job listings."""
from datetime import date, timedelta
from concurrent.futures import ThreadPoolExecutor
import re
from urllib.parse import urlencode
import requests
from bs4 import BeautifulSoup

SOURCE='Вакансии'
ROLES=[
 ('Операционный директор',r'операционн\w* директор|\bcoo\b|head of operations'),
 ('Коммерческий директор',r'коммерческ\w* директор|\bcco\b|директор по продажам|head of sales'),
 ('Генеральный директор',r'генеральн\w* директор|\bceo\b'),
 ('Исполнительный директор',r'исполнительн\w* директор'),
 ('Руководитель продаж',r'руководител[ья] отдела продаж'),
 ('Директор по развитию',r'директор по развитию'),
 ('Управляющий',r'управляющ\w* (?:директор|партн[её]р|бизнес|компани|стартап)|руководитель (?:компании|стартапа)|директор по развитию бизнеса')]
CITIES='Санкт-Петербург Москва Казань Екатеринбург Новосибирск Нижний_Новгород Самара Уфа Краснодар Воронеж Ростов-на-Дону Пермь Томск Тюмень Калининград Челябинск Красноярск Сочи Омск Владивосток Ижевск Саратов Тула Ярославль Люберцы'.split()
CITIES=[city.replace('_',' ') for city in CITIES]
def job(url,title,org,role,city,mode,size,about,money='',experience='',published='',photo='p14',aliases=''):
    return dict(cat=5,url=url,title=title,org=org,topic=role,place='Россия',mode=mode,
                size=size,about=about,money=money,experience=experience,published=published,
                end='',open=None,details=aliases,ru=dict(title=title,places=['Россия'],city=city,photo=photo,about=about))

def match(title,body):
    if re.search(r'ассистент|помощник|заместител|резюме|рекомендация кандидата|ищу работу',title,re.I):return
    role=next((name for name,pattern in ROLES if re.search(pattern,title,re.I)),None)
    if not role or re.search(r'оборот.{0,12}млрд|крупн\w* (?:федеральн\w* |российск\w* )?(?:компан|холдинг|сет)|крупнейш|\b\d{3,}\+? (?:сотрудник|человек)|релокация за рубеж',body,re.I):return
    if re.search(r'стартап|start-?up',body[:280],re.I):size='Стартап'
    elif re.search(r'небольш\w+ .{0,16}(?:компан|команд|бизнес)|малый бизнес|команд\w* (?:до |из |около )?\d{1,2} (?:человек|сотрудник)',body,re.I):size='Малая команда'
    elif re.search(r'собственник|фаундер|основател',body,re.I):size='Размер уточнить'
    else:return
    return role,size

def page(url):
    r=requests.get(url,timeout=12)
    r.raise_for_status()
    return BeautifulSoup(r.content,'html.parser')

def sections(body):
    markers=re.compile(r'\b(задачи|обязанности|чем предстоит заниматься|что предстоит делать|за что вы будете отвечать|зона ответственности|требования|кого мы ищем|что для нас важно|мы ожидаем|условия|контакты|откликнуться|что предлагаем)\s*:',re.I)
    fields={}
    matches=list(markers.finditer(body))
    for i,m in enumerate(matches):
        label=m[1].lower()
        if label in ('контакты','условия','откликнуться','что предлагаем'):continue
        key='requirements' if label in ('требования','кого мы ищем','что для нас важно','мы ожидаем') else 'tasks'
        text=body[m.end():matches[i+1].start() if i+1<len(matches) else None].strip(' -—•')
        text=re.split(r'https?://|@|📩',text)[0].strip()
        if text:fields[key]=text if len(text)<=240 else text[:238].rsplit(' ',1)[0]+'…'
    return fields

def telegram(s):
    for post in s.select('[data-post]'):
        msg=post.select_one('.tgme_widget_message_text')
        stamp=post.select_one('time[datetime]')
        if not msg or not stamp:continue
        if post['data-post'] in ('vacancyCRC/18219','vacancyCRC/18225'):continue  # повторы c_level_top/4383
        published=stamp['datetime'][:10]
        if published<str(date.today()-timedelta(days=30)):continue
        body=' '.join(msg.get_text(' ',strip=True).split())
        if re.search('вакансия закрыта|поиск завершён|вакансия в архиве',body,re.I):continue
        result=match(body[:100],body)
        if not result:continue
        role,size=result
        city=next((c for c in CITIES if re.search(r'\b'+c+r'\b',body[:320],re.I)),None)
        if not city and not re.search(r'по России|из России|локация.{0,5}Россия|по РФ',body[:320],re.I):continue
        if re.search('Ташкент|Алматы|Минск|Дубай|Казахстан|Узбекистан|релокац',body[:300],re.I):continue
        mode='В офисе' if re.search('не удал[её]н|не гибрид',body,re.I) else 'Гибрид' if re.search('гибрид',body,re.I) else 'Удалённо' if re.search('удал[её]н',body,re.I) else 'В офисе' if 'офис' in body.lower() else 'Уточнить формат'
        name=re.search(r'КОМПАНИЯ:\s*([^☄️\n]{2,55}?)(?: ЛОКАЦИЯ| — | \()',body)
        salary=re.search(r'(?:от |до )?\d{2,3}[ .]?000\s*(?:₽|руб)',body,re.I)
        desc=re.split('Контакты|☄|Резюме|@|https?://',body)[0].strip()[:350]
        entry=job('https://t.me/'+post['data-post'],role,name[1] if name else 'Источник · '+post['data-post'].split('/')[0],
                  role,city or '',mode,size,desc,salary[0] if salary else '',published=published)
        entry.update(sections(body))
        for link in msg.select('a[href^="https://"]'):
            if link.get_text(strip=True).lower() in ('сайт компании','наш сайт','сайт работодателя'):
                entry['companyUrl']=link['href']
                break
        yield entry

def hh(s):
    for card in s.select('[data-qa="vacancy-serp__vacancy"]'):
        def field(key):
            node=card.select_one('[data-qa="'+key+'"]')
            return ' '.join(node.stripped_strings) if node else ''
        link=card.select_one('[data-qa="serp-item__title"][href]')
        if not link:continue
        code=re.search(r'/vacancy/(\d+)',link['href'])
        title=link.get_text(strip=True)
        body=' '.join(card.stripped_strings)
        result=match(title,body)
        if not code or not result:continue
        role,size=result
        city=field('vacancy-serp__vacancy-address').split(',')[0]
        if city not in CITIES:continue
        about=field('vacancy-serp__vacancy_snippet_responsibility')
        entry=job('https://hh.ru/vacancy/'+code[1],title if re.search('[а-яА-Я]',title) else role,
                  field('vacancy-serp__vacancy-employer') or 'hh.ru',role,city,
                  'Удалённо' if 'удалённо' in body else 'Уточнить формат',size,about,
                  field('vacancy-serp__vacancy-compensation'),field('vacancy-serp__vacancy-work-experience'),aliases=title)
        entry.update(tasks=about,requirements=field('vacancy-serp__vacancy_snippet_requirement'))
        yield entry

def collect(old):
    urls=['https://t.me/s/'+name+query for name in ('c_level_top','vacanciesbest','vacancyCRC')
          for query in ('','?q=COO','?q=стартап','?q=небольшую')]
    urls+=['https://hh.ru/search/vacancy?'+urlencode(dict(area=113,text=role+' стартап',enable_snippets='true')) for role,_ in ROLES]
    channels=('execselect','MVTOPvacancy','rabota_fashion','startup_job_russia','theyseeku','forallsales')
    urls.extend('https://t.me/s/'+name+'?q='+role for name in channels
                for role in ('операционный директор','коммерческий директор','исполнительный директор','управляющий'))
    def search(url):
        try:
            s=page(url)
            if s.select_one('[data-post]'):return list(telegram(s))
            if s.select_one('[data-qa="vacancy-serp__vacancy"]'):return list(hh(s))
        except Exception as exc:print('Вакансии',str(exc)[:100],flush=True)
    entries={x['url']:x for x in old if x['cat']==5}
    cutoff=str(date.today()-timedelta(days=30))
    with ThreadPoolExecutor(4) as pool:
        results=list(pool.map(search,urls))
        recent={x['url'] for x in entries.values() if (x.get('published') or x['found'])>=cutoff and x.get('open') is not False}
        recent.update(x['url'] for rows in results if rows for x in rows)
        if len(recent)<31:
            extra=['https://t.me/s/'+channel+'?q='+role for channel in channels+('c_level_top','vacancyCRC','vacanciesbest')
                   for role in ('директор по развитию','генеральный директор','руководитель отдела продаж')]
            results.extend(pool.map(search,extra))
    if all(r is None for r in results):raise RuntimeError('Нет доступных источников вакансий')
    sites={x['org']:x['companyUrl'] for x in entries.values() if x.get('companyUrl')}
    for rows in results:
        for x in rows or []:
            prior=entries.get(x['url'],{})
            if prior.get('curated'):continue
            if x['org'] in sites:x.setdefault('companyUrl',sites[x['org']])
            if not prior and any(a['org']==x['org'] and a['topic']==x['topic'] and a['ru'].get('city')==x['ru'].get('city')
                                 and (a['org'] in sites or a['about']==x['about']) and (a.get('published') or a.get('found',''))>=cutoff for a in entries.values()):continue
            entries[x['url']]=x
    return list(entries.values())
