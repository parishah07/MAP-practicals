import grpc
import calculator_pb2
import calculator_pb2_grpc

def run():
    with grpc.insecure_channel("localhost:50051") as channel:
        stub = calculator_pb2_grpc.CalculatorStub(channel)

        response = stub.Add(calculator_pb2.TwoNumbers(num1=10, num2=20))
        print("Addition Result:", response.value)

        response = stub.Multiply(calculator_pb2.TwoNumbers(num1=5, num2=4))
        print("Multiplication Result:", response.value)

        response = stub.SquareRoot(calculator_pb2.Number(value=16))
        print("Square Root Result:", response.value)

if __name__ == "__main__":
    run()
