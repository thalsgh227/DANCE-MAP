
from getpass import getpass
from pwdlib import PasswordHash

password_hash = PasswordHash.recommended()

password = getpass("관리자 비밀번호 입력: ")
confirm = getpass("비밀번호 다시 입력: ")

if password != confirm:
    print("비밀번호가 일치하지 않습니다.")
elif len(password) < 12:
    print("비밀번호는 최소 12자 이상으로 설정해 주세요.")
else:
    hashed = password_hash.hash(password)
    print("\n관리자 비밀번호 해시:")
    print(hashed)
